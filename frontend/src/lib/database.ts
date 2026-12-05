export type DatabaseTarget = "local" | "cloud" | "neon" | "unknown";

export function describeDatabaseTarget(connectionString = process.env.DATABASE_URL): {
  target: DatabaseTarget;
  host: string;
} {
  if (!connectionString?.trim()) {
    return { target: "unknown", host: "unconfigured" };
  }
  try {
    const url = new URL(connectionString.replace(/^postgres:/, "postgresql:"));
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return { target: "local", host };
    }
    if (host.endsWith("db.prisma.io") || host.includes("prisma")) {
      return { target: "cloud", host };
    }
    if (
      host.endsWith(".neon.tech") ||
      host.includes(".neon.") ||
      host.endsWith(".neon.database") ||
      host.includes("neon.tech")
    ) {
      return { target: "neon", host };
    }
    return { target: "unknown", host };
  } catch {
    return { target: "unknown", host: "invalid-url" };
  }
}

export function resolvePoolSize(env: NodeJS.ProcessEnv = process.env): number {
  const target = describeDatabaseTarget(env.DATABASE_URL).target;
  const managed = target === "cloud" || target === "neon";
  const fallback = managed ? "8" : "12";
  const parsed = Number(env.DATABASE_POOL_SIZE ?? fallback);
  if (!Number.isFinite(parsed) || parsed <= 0) return Number(fallback);
  // Keep pools modest for Neon/Prisma Postgres while allowing denser local Docker usage.
  return Math.min(Math.floor(parsed), managed ? 12 : 24);
}