import { log } from "@/lib/logging";

type RedisLike = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options?: { EX?: number; PX?: number }): Promise<unknown>;
  del(...keys: string[]): Promise<unknown>;
  incr(key: string): Promise<number>;
  pExpire(key: string, ttlMs: number): Promise<unknown>;
  sAdd(key: string, ...members: string[]): Promise<unknown>;
  sMembers(key: string): Promise<string[]>;
  eval(script: string, options: { keys: string[]; arguments: string[] }): Promise<unknown>;
  quit(): Promise<unknown>;
};

declare global {
  var __neurocartRedis: RedisLike | null | undefined;
  var __neurocartRedisStatus: "disabled" | "connecting" | "ready" | "error" | undefined;
}

let connectPromise: Promise<RedisLike | null> | null = null;

export function getRedisUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  const value = env.REDIS_URL?.trim() || env.VALKEY_URL?.trim();
  return value || null;
}

export function redisStatus() {
  return globalThis.__neurocartRedisStatus ?? (getRedisUrl() ? "connecting" : "disabled");
}

export async function getRedis(): Promise<RedisLike | null> {
  const url = getRedisUrl();
  if (!url) {
    globalThis.__neurocartRedisStatus = "disabled";
    return null;
  }
  if (globalThis.__neurocartRedis) return globalThis.__neurocartRedis;
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    try {
      const mod = await import("redis");
      const client = mod.createClient({ url, disableOfflineQueue: true, socket: { connectTimeout: 1500, reconnectStrategy: false } });
      client.on("error", (error: unknown) => {
        globalThis.__neurocartRedisStatus = "error";
        globalThis.__neurocartRedis = null;
        log.error("redis_error", {
          error: error instanceof Error ? error.name : "RedisError",
        });
      });
      await client.connect();
      const adapter: RedisLike = {
        get: key => client.get(key), set: (key, value, options) => client.set(key, value, options),
        del: (...keys) => client.del(keys), incr: key => client.incr(key),
        pExpire: (key, ttl) => client.pExpire(key, ttl), sAdd: (key, ...members) => client.sAdd(key, members),
        sMembers: key => client.sMembers(key), eval: (script, options) => client.eval(script, options),
        quit: () => client.quit(),
      };
      globalThis.__neurocartRedis = adapter;
      globalThis.__neurocartRedisStatus = "ready";
      return adapter;
    } catch (error) {
      globalThis.__neurocartRedisStatus = "error";
      log.error("redis_connect_failed", {
        error: error instanceof Error ? error.name : "RedisError",
      });
      return null;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}
