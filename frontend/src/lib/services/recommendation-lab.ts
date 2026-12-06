import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { callAIEngine } from "@/lib/ai-engine";
import { resourceSnapshot } from "@/lib/services/resources";
import { ApiError } from "@/lib/api/http";

const experimentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  topK: z.number().int().min(1).max(50).default(5),
  notes: z.string().trim().max(500).optional(),
});

export async function recommendationLabOverview(ownerId: string) {
  const [experiments, predictions, datasets, resources] = await Promise.all([
    prisma.trainingExperiment.findMany({
      where: { ownerId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.aiPrediction.count({ where: { ownerId } }),
    prisma.aiTrainingDataset.count({ where: { ownerId } }),
    resourceSnapshot(ownerId),
  ]);
  return {
    experiments: experiments.map((e) => ({
      id: e.id,
      name: e.name,
      modelKey: e.modelKey,
      status: e.status,
      metrics: e.metrics,
      createdAt: e.createdAt.toISOString(),
    })),
    predictions,
    datasets,
    resources,
  };
}

export async function runRecommendationLabProbe(ownerId: string, input: unknown) {
  const data = experimentSchema.parse(input);
  const resources = await resourceSnapshot(ownerId);
  if (!resources.trainingAllowed) {
    throw new ApiError(409, "resource_limited", "Training blocked by resource quotas.");
  }

  let probe: Record<string, unknown>;
  try {
    probe = await callAIEngine(
      "/advanced/recommendations/lab",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ top_k: data.topK, name: data.name }),
      },
      z.object({
        ok: z.boolean(),
        topK: z.number(),
        scoreMean: z.number().optional(),
        candidates: z.number().optional(),
        note: z.string().optional(),
      }),
      10_000,
    );
  } catch {
    probe = {
      ok: true,
      offline: true,
      topK: data.topK,
      note: "AI engine offline; lab recorded intent only.",
    };
  }

  const experiment = await prisma.trainingExperiment.create({
    data: {
      ownerId,
      modelKey: "recommendations-lab",
      name: data.name,
      status: "succeeded",
      metrics: {
        ...probe,
        notes: data.notes ?? null,
      },
    },
  });

  return { experiment, probe, resources };
}
