export type DatabaseTarget = "local" | "cloud" | "neon" | "unknown";

export type DatabaseUrlKind = "runtime" | "migrate";

type EnvLike = Record<string, string | undefined>;

function asPostgresUrl(connectionString: string): URL {
  return new URL(connectionString.replace(/^postgres:/i, "postgresql:"));
}

export function describeDatabaseTarget(connectionString = process.env.DATABASE_URL): {
  target: DatabaseTarget;
  host: string;
  pooled: boolean;
} {
  if (!connectionString?.trim()) {
    return { target: "unknown", host: "unconfigured", pooled: false };
  }
  try {
    const url = asPostgresUrl(connectionString);
    const host = url.hostname.toLowerCase();
    const pooled =
      host.includes("-pooler.") ||
      url.searchParams.get("pgbouncer") === "true" ||
      url.searchParams.get("connection_limit") !== null;
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return { target: "local", host, pooled };
    }
    if (host.endsWith("db.prisma.io") || host.includes("prisma")) {
      return { target: "cloud", host, pooled };
    }
    if (
      host.endsWith(".neon.tech") ||
      host.includes(".neon.") ||
      host.endsWith(".neon.database") ||
      host.includes("neon.tech")
    ) {
      return { target: "neon", host, pooled };
    }
    return { target: "unknown", host, pooled };
  } catch {
    return { target: "unknown", host: "invalid-url", pooled: false };
  }
}

export function resolvePoolSize(env: EnvLike = process.env): number {
  const target = describeDatabaseTarget(env.DATABASE_URL).target;
  const managed = target === "cloud" || target === "neon";
  const fallback = managed ? "8" : "12";
  const parsed = Number(env.DATABASE_POOL_SIZE ?? fallback);
  if (!Number.isFinite(parsed) || parsed <= 0) return Number(fallback);
  // Keep pools modest for Neon/Prisma Postgres while allowing denser local Docker usage.
  return Math.min(Math.floor(parsed), managed ? 12 : 24);
}

/** Prefer a direct (non-pooler) URL for prisma migrate deploy / pg_dump. */
export function resolveMigrateDatabaseUrl(env: EnvLike = process.env): string | null {
  const candidates = [
    env.DIRECT_DATABASE_URL,
    env.DATABASE_URL_UNPOOLED,
    env.CLOUD_DATABASE_URL,
    env.DATABASE_URL,
  ];
  for (const candidate of candidates) {
    const value = candidate?.trim();
    if (!value) continue;
    const meta = describeDatabaseTarget(value);
    if (!meta.pooled) return value;
  }
  // Last resort: allow pooled URL but callers should prefer migrate against direct.
  return env.CLOUD_DATABASE_URL?.trim() || env.DATABASE_URL?.trim() || null;
}

export function resolveRuntimeDatabaseUrl(env: EnvLike = process.env): string | null {
  return env.DATABASE_URL?.trim() || null;
}

export function buildPgSslOption(connectionString: string | undefined) {
  if (!connectionString) return undefined;
  try {
    const url = asPostgresUrl(connectionString);
    const mode = (url.searchParams.get("sslmode") ?? "").toLowerCase();
    const managed = describeDatabaseTarget(connectionString).target !== "local";
    if (mode === "disable") return undefined;
    if (managed || mode === "require" || mode === "verify-full" || mode === "verify-ca") {
      return { rejectUnauthorized: mode !== "no-verify" };
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function buildPgPoolConfig(
  connectionString = process.env.DATABASE_URL,
  env: EnvLike = process.env,
) {
  const meta = describeDatabaseTarget(connectionString);
  const max = resolvePoolSize(env);
  return {
    connectionString,
    max,
    // Transaction-mode poolers dislike long-lived session state; keep idle short on managed hosts.
    idleTimeoutMillis: meta.target === "local" ? 30_000 : 10_000,
    connectionTimeoutMillis: meta.target === "local" ? 5_000 : 10_000,
    allowExitOnIdle: env.NODE_ENV !== "production",
    keepAlive: true,
    ssl: buildPgSslOption(connectionString),
    application_name: "neurocart-api",
  };
}
