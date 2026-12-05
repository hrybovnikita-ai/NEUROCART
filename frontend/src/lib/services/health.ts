import { Prisma } from "@prisma/client";
import { checkAIEngineHealth, type AIEngineHealth } from "@/lib/ai-engine";
import { apiMonitorSummary } from "@/lib/api-monitor";
import { cacheGet, cacheSet, cacheStats } from "@/lib/cache";
import { describeDatabaseTarget } from "@/lib/database";
import { databasePoolSize, prisma } from "@/lib/prisma";

export type SystemHealthPayload = ReturnType<typeof buildHealth>;

export async function getSystemHealth() {
  const cacheKey = "system-health:v2";
  const cached = cacheGet<SystemHealthPayload>(cacheKey);
  if (cached) return cached;

  const [databaseAvailable, aiEngine] = await Promise.all([
    prisma.$queryRaw(Prisma.sql`SELECT 1`)
      .then(() => true)
      .catch(() => false),
    checkAIEngineHealth(),
  ]);
  const health = buildHealth(databaseAvailable, aiEngine);
  cacheSet(cacheKey, health, 5_000);
  return health;
}

function buildHealth(databaseAvailable: boolean, aiEngine: AIEngineHealth | null) {
  const aiEngineAvailable = aiEngine !== null;
  const databaseInfo = describeDatabaseTarget();
  const api = apiMonitorSummary();
  return {
    status: databaseAvailable && aiEngine?.status === "ok" ? "ok" as const : "degraded" as const,
    database: databaseAvailable ? "online" as const : "offline" as const,
    databaseTarget: databaseInfo.target,
    connectionPoolSize: databasePoolSize,
    aiEngine: aiEngineAvailable ? "online" as const : "offline" as const,
    models: aiEngine?.models ?? null,
    aiMonitoring: aiEngine?.monitoring
      ? {
        requestsTotal: aiEngine.monitoring.requestsTotal,
        errorsTotal: aiEngine.monitoring.errorsTotal,
        errorRate: aiEngine.monitoring.errorRate,
        avgLatencyMs: aiEngine.monitoring.avgLatencyMs,
      }
      : null,
    apiMonitoring: {
      requestsTotal: api.requestsTotal,
      errorsTotal: api.errorsTotal,
      errorRate: api.errorRate,
    },
    cache: cacheStats(),
    checkedAt: new Date().toISOString(),
  };
}
