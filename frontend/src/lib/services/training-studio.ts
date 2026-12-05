import { Prisma } from "@prisma/client";
import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  ensureDefaultAiModels,
  queueRecommendationTraining,
  recordExecution,
  runRecommendationTraining,
} from "@/lib/services/ai-platform";

const studioResponseSchema = z.object({
  modelKey: z.string(),
  status: z.string().optional(),
  model: z.string().optional(),
  metrics: z.record(z.string(), z.unknown()).optional(),
  history: z.array(z.record(z.string(), z.unknown())).optional(),
  dataSource: z.string().optional(),
  samples: z.number().optional(),
  epochs: z.number().optional(),
  framework: z.string().optional(),
});

export async function listTrainingExperiments(ownerId: string) {
  return prisma.trainingExperiment.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
}

export async function runTrainingStudio(
  ownerId: string,
  input: { modelKey: "recommendations" | "churn"; epochs?: number; samples?: number; name?: string },
) {
  await ensureDefaultAiModels(ownerId);
  const experiment = await prisma.trainingExperiment.create({
    data: {
      ownerId,
      name: input.name?.trim() || `${input.modelKey} experiment`,
      modelKey: input.modelKey,
      status: "running",
      hyperparams: {
        epochs: input.epochs ?? 40,
        samples: input.samples ?? 400,
      },
      updatedAt: new Date(),
    },
  });

  const started = Date.now();
  try {
    if (input.modelKey === "recommendations") {
      const { result, dataset } = await runRecommendationTraining(ownerId);
      const updated = await prisma.trainingExperiment.update({
        where: { id: experiment.id },
        data: {
          status: "succeeded",
          metrics: result.metrics as Prisma.InputJsonValue,
          datasetId: dataset.id,
          updatedAt: new Date(),
        },
      });
      await writeAuditLog({
        ownerId,
        actorId: ownerId,
        action: "ai.studio.train",
        resource: "TrainingExperiment",
        resourceId: experiment.id,
        metadata: { modelKey: input.modelKey },
      });
      return { experiment: updated, result };
    }

    const result = await callAIEngine(
      "/train/studio",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: "churn",
          epochs: input.epochs ?? 40,
          samples: input.samples ?? 400,
        }),
      },
      studioResponseSchema,
      120_000,
    );

    await prisma.aiModelMetadata.upsert({
      where: { ownerId_key: { ownerId, key: "churn-prediction" } },
      create: {
        ownerId,
        key: "churn-prediction",
        name: "Customer Churn Prediction",
        framework: "PyTorch",
        status: "ready",
        metrics: (result.metrics ?? {}) as Prisma.InputJsonValue,
        trainedAt: new Date(),
        updatedAt: new Date(),
      },
      update: {
        status: "ready",
        metrics: (result.metrics ?? {}) as Prisma.InputJsonValue,
        trainedAt: new Date(),
        updatedAt: new Date(),
      },
    });

    await recordExecution(ownerId, {
      route: "/train/studio",
      modelKey: "churn-prediction",
      ok: true,
      latencyMs: Date.now() - started,
      metrics: (result.metrics ?? {}) as Prisma.InputJsonValue,
    });

    const updated = await prisma.trainingExperiment.update({
      where: { id: experiment.id },
      data: {
        status: "succeeded",
        metrics: (result.metrics ?? result) as Prisma.InputJsonValue,
        updatedAt: new Date(),
      },
    });

    await writeAuditLog({
      ownerId,
      actorId: ownerId,
      action: "ai.studio.train",
      resource: "TrainingExperiment",
      resourceId: experiment.id,
      metadata: { modelKey: input.modelKey },
    });

    return { experiment: updated, result };
  } catch (error) {
    await prisma.trainingExperiment.update({
      where: { id: experiment.id },
      data: {
        status: "failed",
        notes: error instanceof Error ? error.message : String(error),
        updatedAt: new Date(),
      },
    });
    throw error;
  }
}

export async function queueStudioTraining(ownerId: string, modelKey: "recommendations" | "churn") {
  if (modelKey === "recommendations") {
    return queueRecommendationTraining(ownerId);
  }
  return runTrainingStudio(ownerId, { modelKey: "churn" });
}
