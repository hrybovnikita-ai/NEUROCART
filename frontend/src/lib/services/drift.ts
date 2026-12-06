import { Prisma } from "@prisma/client";
import { z } from "zod";
import { detectMetricDrift } from "@/lib/ai/drift";
import { ApiError } from "@/lib/api/http";
import { emitPlatformEvent } from "@/lib/events/emit";
import { prisma } from "@/lib/prisma";
import { callAIEngine } from "@/lib/ai-engine";

const baselineSchema = z.object({
  modelKey: z.string().trim().min(2).max(80),
  version: z.string().trim().min(1).max(80),
  metricName: z.string().trim().min(2).max(80),
  baselineValue: z.number().finite(),
  threshold: z.number().positive().max(5).optional(),
  sampleSize: z.number().int().min(0).max(1_000_000).optional(),
});

const checkSchema = z.object({
  modelKey: z.string().trim().min(2).max(80),
  version: z.string().trim().min(1).max(80),
  metricName: z.string().trim().min(2).max(80),
  currentValue: z.number().finite(),
});

export async function listDriftBaselines(ownerId: string) {
  return prisma.driftBaseline.findMany({
    where: { ownerId },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
}

export async function upsertDriftBaseline(ownerId: string, input: unknown) {
  const data = baselineSchema.parse(input);
  return prisma.driftBaseline.upsert({
    where: {
      ownerId_modelKey_version_metricName: {
        ownerId,
        modelKey: data.modelKey,
        version: data.version,
        metricName: data.metricName,
      },
    },
    create: {
      ownerId,
      modelKey: data.modelKey,
      version: data.version,
      metricName: data.metricName,
      baselineValue: data.baselineValue,
      threshold: data.threshold ?? 0.15,
      sampleSize: data.sampleSize ?? 0,
    },
    update: {
      baselineValue: data.baselineValue,
      threshold: data.threshold ?? 0.15,
      sampleSize: data.sampleSize ?? 0,
    },
  });
}

export async function checkDrift(ownerId: string, input: unknown) {
  const data = checkSchema.parse(input);
  const baseline = await prisma.driftBaseline.findUnique({
    where: {
      ownerId_modelKey_version_metricName: {
        ownerId,
        modelKey: data.modelKey,
        version: data.version,
        metricName: data.metricName,
      },
    },
  });
  if (!baseline) throw new ApiError(404, "not_found", "Drift baseline not found.");

  let engineAssist: Record<string, unknown> | null = null;
  try {
    engineAssist = await callAIEngine(
      "/advanced/drift/score",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseline: baseline.baselineValue,
          current: data.currentValue,
          threshold: baseline.threshold,
        }),
      },
      z.object({
        drifted: z.boolean(),
        drift: z.number(),
        baseline: z.number(),
        current: z.number(),
        threshold: z.number(),
      }),
      5_000,
    );
  } catch {
    engineAssist = null;
  }

  const result = engineAssist ?? detectMetricDrift({
    baseline: baseline.baselineValue,
    current: data.currentValue,
    threshold: baseline.threshold,
  });

  if (result.drifted) {
    await emitPlatformEvent(ownerId, "ai.drift.detected", {
      modelKey: data.modelKey,
      version: data.version,
      metricName: data.metricName,
      ...result,
    });
  }

  await prisma.driftBaseline.update({
    where: { id: baseline.id },
    data: {
      metadata: { lastCheck: result } as Prisma.InputJsonValue,
    },
  });

  return { baseline, result };
}
