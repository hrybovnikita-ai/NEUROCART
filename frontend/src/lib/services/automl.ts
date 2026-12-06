import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { ensureDefaultAiModels, recordExecution } from "@/lib/services/ai-platform";
import { evaluateFlag } from "@/lib/services/feature-flags";

const automlSchema = z.object({
  status: z.string(),
  reason: z.string().optional(),
  features: z.array(z.string()).optional(),
  candidates: z.array(
    z.object({
      name: z.string(),
      accuracy: z.number(),
      f1: z.number(),
    }),
  ),
  winner: z.string().optional(),
  metrics: z
    .object({
      accuracy: z.number(),
      f1: z.number(),
    })
    .optional(),
  rows: z.number().int().optional(),
});

export async function runAutoMLStudio(
  ownerId: string,
  rows?: Array<Record<string, string | number>>,
  labelKey = "label",
) {
  const flag = await evaluateFlag(ownerId, "automl_studio");
  if (!flag.enabled) {
    return { status: "disabled", candidates: [], reason: "feature_flag_off" };
  }

  await ensureDefaultAiModels(ownerId);
  await prisma.aiModelMetadata.upsert({
    where: { ownerId_key: { ownerId, key: "automl-studio" } },
    create: {
      ownerId,
      key: "automl-studio",
      name: "AutoML Studio",
      framework: "scikit-learn",
      status: "ready",
      updatedAt: new Date(),
    },
    update: { status: "ready", updatedAt: new Date() },
  });

  let trainingRows = rows ?? [];
  if (trainingRows.length === 0) {
    const products = await prisma.product.findMany({
      where: { ownerId },
      take: 200,
      select: { price: true, stock: true, isActive: true },
    });
    trainingRows = products.map((product) => ({
      price: Number(product.price),
      stock: product.stock,
      active: product.isActive ? 1 : 0,
      label: product.stock > 20 ? "healthy" : "risk",
    }));
  }

  const started = Date.now();
  const result = await callAIEngine(
    "/train/automl",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rows: trainingRows, labelKey }),
    },
    automlSchema,
    60_000,
    ownerId,
  );

  await prisma.trainingExperiment.create({
    data: {
      ownerId,
      name: `AutoML ${new Date().toISOString().slice(0, 16)}`,
      modelKey: "automl-studio",
      status: result.status === "ready" ? "succeeded" : "failed",
      hyperparams: { labelKey, candidates: result.candidates.length },
      metrics: result.metrics ?? { status: result.status, reason: result.reason ?? null },
      updatedAt: new Date(),
    },
  });

  await recordExecution(ownerId, {
    route: "/train/automl",
    modelKey: "automl-studio",
    ok: result.status === "ready",
    latencyMs: Date.now() - started,
    metrics: result.metrics ?? { status: result.status },
  });
  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "ai.automl",
    resource: "TrainingExperiment",
    metadata: { winner: result.winner ?? null, status: result.status },
  });

  return result;
}
