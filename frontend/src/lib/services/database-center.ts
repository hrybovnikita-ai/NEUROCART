import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { cacheStats } from "@/lib/cache";
import { describeDatabaseTarget, resolvePoolSize } from "@/lib/database";
import { evaluateDuckDb } from "@/lib/duckdb-analytics";
import { pgvectorAvailabilityNote } from "@/lib/embeddings";
import { databasePoolSize, prisma } from "@/lib/prisma";
import { redisStatus } from "@/lib/redis";
import { getSqliteLabStatus } from "@/lib/sqlite-lab";

function redactConnectionHost(connectionString = process.env.DATABASE_URL) {
  const info = describeDatabaseTarget(connectionString);
  return { target: info.target, host: info.host };
}

export async function getDatabaseCenterOverview(actor: { id: string; email: string }) {
  const [sizeRow, tables, indexes, migrations, backups, auditRecent, slowish] = await Promise.all([
    prisma.$queryRaw<Array<{ size: string; db: string }>>(Prisma.sql`
      SELECT current_database() AS db,
             pg_size_pretty(pg_database_size(current_database())) AS size
    `),
    prisma.$queryRaw<Array<{ table_name: string; estimated_rows: bigint; size: string }>>(Prisma.sql`
      SELECT c.relname AS table_name,
             COALESCE(s.n_live_tup, 0)::bigint AS estimated_rows,
             pg_size_pretty(pg_total_relation_size(c.oid)) AS size
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
      WHERE n.nspname = 'public' AND c.relkind = 'r'
      ORDER BY COALESCE(s.n_live_tup, 0) DESC, c.relname ASC
      LIMIT 40
    `),
    prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
      SELECT COUNT(*)::int AS count FROM pg_indexes WHERE schemaname = 'public'
    `),
    prisma.$queryRaw<Array<{ migration_name: string; finished_at: Date | null }>>(Prisma.sql`
      SELECT migration_name, finished_at
      FROM "_prisma_migrations"
      ORDER BY finished_at DESC NULLS LAST, migration_name DESC
      LIMIT 12
    `),
    prisma.backupRecord.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        target: true,
        kind: true,
        status: true,
        fileName: true,
        byteSize: true,
        createdAt: true,
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        action: true,
        resource: true,
        resourceId: true,
        actorId: true,
        createdAt: true,
      },
    }),
    prisma.$queryRaw<Array<{ query: string; calls: number; mean_ms: number; total_ms: number }>>(Prisma.sql`
      SELECT LEFT(query, 160) AS query,
             calls::int AS calls,
             ROUND((mean_exec_time)::numeric, 2)::float8 AS mean_ms,
             ROUND((total_exec_time)::numeric, 2)::float8 AS total_ms
      FROM pg_stat_statements
      ORDER BY mean_exec_time DESC
      LIMIT 8
    `).catch(() => [] as Array<{ query: string; calls: number; mean_ms: number; total_ms: number }>),
  ]);

  const duckdb = evaluateDuckDb();
  const sqlite = getSqliteLabStatus();
  const connection = redactConnectionHost();

  return {
    generatedAt: new Date().toISOString(),
    viewer: { id: actor.id, email: actor.email },
    connection: {
      ...connection,
      poolSize: databasePoolSize,
      configuredPoolCap: resolvePoolSize(),
      redis: redisStatus(),
    },
    database: {
      name: sizeRow[0]?.db ?? "unknown",
      size: sizeRow[0]?.size ?? "unknown",
      tableCount: tables.length,
      indexCount: indexes[0]?.count ?? 0,
    },
    tables: tables.map((row) => ({
      name: row.table_name,
      estimatedRows: Number(row.estimated_rows),
      size: row.size,
    })),
    migrations: migrations.map((row) => ({
      name: row.migration_name,
      finishedAt: row.finished_at?.toISOString() ?? null,
    })),
    backups,
    auditRecent,
    queryPerformance: {
      source: slowish.length > 0 ? "pg_stat_statements" : "unavailable",
      items: slowish,
      note:
        slowish.length > 0
          ? "Top statements by mean execution time."
          : "pg_stat_statements is not enabled on this host. Table stats and API monitoring remain available.",
    },
    cache: cacheStats(),
    platforms: {
      postgresql: "primary",
      redisValkey: redisStatus(),
      pgvector: pgvectorAvailabilityNote(),
      sqlite: sqlite,
      duckdb,
    },
    integrityToken: createHash("sha256")
      .update(`${connection.host}:${sizeRow[0]?.size ?? ""}:${tables.length}`)
      .digest("hex")
      .slice(0, 12),
  };
}

export async function recordBackupHistory(input: {
  ownerId?: string | null;
  target: "local" | "cloud";
  kind?: string;
  status: "succeeded" | "failed";
  fileName?: string;
  byteSize?: number;
  checksum?: string;
  detail?: string;
}) {
  return prisma.backupRecord.create({
    data: {
      ownerId: input.ownerId ?? null,
      target: input.target,
      kind: input.kind ?? "schema",
      status: input.status,
      fileName: input.fileName,
      byteSize: input.byteSize,
      checksum: input.checksum,
      detail: input.detail,
    },
  });
}
