import { Prisma } from "@prisma/client";
import { checkAIEngineHealth } from "@/lib/ai-engine";
import { prisma } from "@/lib/prisma";

export async function getSystemHealth() {
  const [databaseAvailable, aiEngine] = await Promise.all([
    prisma.$queryRaw(Prisma.sql`SELECT 1`)
      .then(() => true)
      .catch(() => false),
    checkAIEngineHealth(),
  ]);
  const aiEngineAvailable = aiEngine !== null;

  return {
    status: databaseAvailable && aiEngineAvailable ? "ok" as const : "degraded" as const,
    database: databaseAvailable ? "online" as const : "offline" as const,
    aiEngine: aiEngineAvailable ? "online" as const : "offline" as const,
    models: aiEngine?.models ?? null,
    checkedAt: new Date().toISOString(),
  };
}
