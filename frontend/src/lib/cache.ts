import { getRedis, getRedisUrl, redisStatus } from "@/lib/redis";

type CacheEntry<T> = { value: T; expiresAt: number; tags?: string[] };

const store = new Map<string, CacheEntry<unknown>>();
const tagIndex = new Map<string, Set<string>>();
const inflight = new Map<string, Promise<unknown>>();
const MAX_ENTRIES = 500;
let generation = 0;
let hits = 0;
let misses = 0;

function indexTags(key: string, tags?: string[]) {
  if (!tags?.length) return;
  for (const tag of tags) {
    const set = tagIndex.get(tag) ?? new Set<string>();
    set.add(key);
    tagIndex.set(tag, set);
  }
}

function dropKey(key: string) {
  const entry = store.get(key);
  store.delete(key);
  if (!entry?.tags) return;
  for (const tag of entry.tags) {
    const set = tagIndex.get(tag);
    if (!set) continue;
    set.delete(key);
    if (set.size === 0) tagIndex.delete(tag);
  }
}

export function cacheGetSync<T>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) {
    misses += 1;
    return undefined;
  }
  if (entry.expiresAt <= Date.now()) {
    dropKey(key);
    misses += 1;
    return undefined;
  }
  hits += 1;
  return entry.value as T;
}

/** @deprecated Prefer cacheGetAsync when Redis may be configured. Sync memory fallback. */
export function cacheGet<T>(key: string): T | undefined {
  return cacheGetSync<T>(key);
}

export function cacheSetSync<T>(key: string, value: T, ttlMs = 15_000, tags?: string[]): void {
  dropKey(key);
  if (store.size >= MAX_ENTRIES) {
    const first = store.keys().next().value;
    if (first) dropKey(first);
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs, tags });
  indexTags(key, tags);
}

export function cacheSet<T>(key: string, value: T, ttlMs = 15_000, tags?: string[]): void {
  cacheSetSync(key, value, ttlMs, tags);
  void getRedis()
    .then(async (redis) => {
      if (!redis) return;
      await redis.set(`nc:${key}`, JSON.stringify(value), { PX: Math.max(1, ttlMs) });
      if (tags?.length) {
        for (const tag of tags) {
          await redis.sAdd(`nc:tag:${tag}`, key);
          await redis.pExpire(`nc:tag:${tag}`, Math.max(ttlMs, 60_000));
        }
      }
    })
    .catch(() => undefined);
}

export async function cacheGetOrSet<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  tags?: string[],
): Promise<T> {
  // Capture generation before any await so invalidation during Redis I/O
  // cannot stamp a load that started under a previous cache epoch.
  const epoch = generation;
  const cached = await cacheGetAsync<T>(key);
  if (epoch !== generation) {
    return cacheGetOrSet(key, ttlMs, loader, tags);
  }
  if (cached !== undefined) return cached;
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = loader()
    .then((value) => {
      if (epoch === generation) cacheSet(key, value, ttlMs, tags);
      return value;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

export async function cacheInvalidateTags(tags: string[]) {
  generation += 1;
  inflight.clear();
  for (const tag of tags) {
    const keys = tagIndex.get(tag);
    if (keys) {
      for (const key of [...keys]) dropKey(key);
    }
  }
  const redis = await getRedis();
  if (!redis) return;
  try {
    for (const tag of tags) {
      const members = await redis.sMembers(`nc:tag:${tag}`);
      if (members.length) {
        const keys = members.map((member: string) => `nc:${member}`);
        await redis.del(...keys);
      }
      await redis.del(`nc:tag:${tag}`);
    }
  } catch {
    // optional
  }
}

export async function cacheGetAsync<T>(key: string): Promise<T | undefined> {
  // Process-local cached values would miss invalidations from other workers.
  if (!getRedisUrl()) return cacheGetSync<T>(key);
  const redis = await getRedis();
  if (!redis) return undefined;
  try {
    const raw = await redis.get(`nc:${key}`);
    if (!raw) {
      misses += 1;
      return undefined;
    }
    const parsed = JSON.parse(raw) as T;
    hits += 1;
    return parsed;
  } catch {
    misses += 1;
    return undefined;
  }
}

export function cacheDelete(prefixOrKey: string): void {
  generation += 1;
  inflight.clear();
  if (store.has(prefixOrKey)) {
    dropKey(prefixOrKey);
  } else {
    for (const key of [...store.keys()]) {
      if (key.startsWith(prefixOrKey)) dropKey(key);
    }
  }
  void getRedis()
    .then(async (redis) => {
      if (!redis) return;
      if (!prefixOrKey.includes("*") && !prefixOrKey.endsWith(":")) {
        await redis.del(`nc:${prefixOrKey}`);
      }
    })
    .catch(() => undefined);
}

export function cacheStats() {
  return {
    size: store.size,
    maxEntries: MAX_ENTRIES,
    hits,
    misses,
    hitRate: hits + misses === 0 ? 0 : Number((hits / (hits + misses)).toFixed(4)),
    tags: tagIndex.size,
    inflight: inflight.size,
    backend: redisStatus() === "ready" ? "redis" as const : "memory" as const,
    redis: redisStatus(),
  };
}
