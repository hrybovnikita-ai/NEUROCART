import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_RESOURCE_LIMITS,
  canStartTraining,
  evaluateResourcePressure,
  type ResourceLimits,
  type ResourceUsage,
} from "@/lib/resources/limits";
import { emitPlatformEvent } from "@/lib/events/emit";

const quotaSchema = z.object({
  maxCpuPercent: z.number().int().min(10).max(100).optional(),
  maxRamMb: z.number().int().min(256).max(65536).optional(),
  maxTrainJobs: z.number().int().min(1).max(20).optional(),
  maxFileBytes: z.number().int().min(1_000_000).max(5_000_000_000).optional(),
  maxScheduled: z.number().int().min(1).max(200).optional(),
});

export async function getOrCreateQuota(ownerId: string) {
  const existing = await prisma.resourceQuota.findUnique({ where: { ownerId } });
  if (existing) return existing;
  return prisma.resourceQuota.create({
    data: { ownerId, ...DEFAULT_RESOURCE_LIMITS },
  });
}

export async function updateQuota(ownerId: string, input: unknown) {
  const data = quotaSchema.parse(input);
  await getOrCreateQuota(ownerId);
  return prisma.resourceQuota.update({
    where: { ownerId },
    data,
  });
}

export async function measureUsage(ownerId: string): Promise<ResourceUsage> {
  const mem = process.memoryUsage();
  const [activeTrainJobs, fileAgg, scheduledTasks] = await Promise.all([
    prisma.backgroundJob.count({
      where: {
        ownerId,
        status: { in: ["QUEUED", "RUNNING"] },
        kind: { startsWith: "ai.train" },
      },
    }),
    prisma.fileAsset.aggregate({ where: { ownerId }, _sum: { sizeBytes: true } }),
    prisma.scheduledTask.count({ where: { ownerId, enabled: true } }),
  ]);
  return {
    cpuPercent: Math.min(100, Math.round((mem.external + mem.heapUsed) / (1024 * 1024) / 20)),
    ramMb: Math.round(mem.rss / (1024 * 1024)),
    activeTrainJobs,
    fileBytes: fileAgg._sum.sizeBytes ?? 0,
    scheduledTasks,
  };
}

export async function resourceSnapshot(ownerId: string) {
  const [quota, usage] = await Promise.all([getOrCreateQuota(ownerId), measureUsage(ownerId)]);
  const limits: ResourceLimits = {
    maxCpuPercent: quota.maxCpuPercent,
    maxRamMb: quota.maxRamMb,
    maxTrainJobs: quota.maxTrainJobs,
    maxFileBytes: quota.maxFileBytes,
    maxScheduled: quota.maxScheduled,
  };
  const pressure = evaluateResourcePressure(usage, limits);
  if (!pressure.ok) {
    await emitPlatformEvent(ownerId, "resource.limit.hit", { hits: pressure.hits, usage });
  }
  return {
    limits,
    usage,
    pressure,
    trainingAllowed: canStartTraining(usage, limits),
  };
}
