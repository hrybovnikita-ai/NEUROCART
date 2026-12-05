import { apiMonitorSummary } from "@/lib/api-monitor";
import { cacheStats } from "@/lib/cache";
import { checkAIEngineHealth } from "@/lib/ai-engine";
import { prisma } from "@/lib/prisma";
import { redisStatus } from "@/lib/redis";
import { bullmqStatus } from "@/lib/queue";
import { telemetryConfig } from "@/lib/telemetry";
import { getSqliteLabStatus } from "@/lib/sqlite-lab";
import { evaluateDuckDb } from "@/lib/duckdb-analytics";

export async function getSystemMonitoringDashboard(ownerId: string) {
  const started = Date.now();
  const [dbPing, ai, jobs, predictions, audits, backups, deliveries] = await Promise.all([
    prisma.$queryRaw`SELECT 1`.then(() => "online" as const).catch(() => "offline" as const),
    checkAIEngineHealth(),
    prisma.backgroundJob.findMany({
      where: { ownerId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, kind: true, status: true, createdAt: true, finishedAt: true, error: true },
    }),
    prisma.aiPrediction.groupBy({
      by: ["kind"],
      where: { ownerId, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      _count: { _all: true },
    }),
    prisma.auditLog.count({
      where: { ownerId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    }),
    prisma.backupRecord.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, target: true, kind: true, status: true, checksum: true, createdAt: true },
    }),
    prisma.webhookDelivery.groupBy({
      by: ["status"],
      where: { ownerId, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      _count: { _all: true },
    }),
  ]);

  const monitor = apiMonitorSummary();
  return {
    generatedAt: new Date().toISOString(),
    latencyMs: Date.now() - started,
    services: {
      database: dbPing,
      redis: redisStatus(),
      aiEngine: ai ? (ai.status === "ok" ? "online" : "degraded") : "offline",
      sqliteLab: getSqliteLabStatus().available ? "available" : "unavailable",
      duckdb: evaluateDuckDb().installed ? "installed" : "optional",
      bullmq: bullmqStatus().configured ? "configured" : "disabled",
      telemetry: telemetryConfig().enabled ? "enabled" : "optional",
    },
    api: monitor,
    cache: cacheStats(),
    queue: bullmqStatus(),
    telemetry: telemetryConfig(),
    ai: ai
      ? {
          status: ai.status,
          models: ai.models,
          monitoring: ai.monitoring ?? null,
        }
      : null,
    workspace: {
      jobs: jobs.map((job) => ({
        ...job,
        createdAt: job.createdAt.toISOString(),
        finishedAt: job.finishedAt?.toISOString() ?? null,
      })),
      predictionsLast7Days: predictions.map((row) => ({ kind: row.kind, count: row._count._all })),
      auditEventsLast24h: audits,
      webhookDeliveriesLast7Days: deliveries.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      recentBackups: backups.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
    },
  };
}
