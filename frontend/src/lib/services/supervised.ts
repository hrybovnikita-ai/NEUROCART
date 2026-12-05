import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { supervisedTrainingSchema, supervisedResultSchema } from "@/lib/supervised-schema";
import { prisma } from "@/lib/prisma";

export async function runSupervisedTraining(ownerId: string, input: z.infer<typeof supervisedTrainingSchema>) {
  const result = await callAIEngine("/train/supervised", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }, supervisedResultSchema, 300_000, ownerId);
  await prisma.trainingExperiment.create({ data: {
    ownerId, name: `Supervised ${input.framework}`, modelKey: "supervised", status: "succeeded",
    hyperparams: { epochs: input.epochs, seed: input.seed, version: result.version }, metrics: result.metrics,
    updatedAt: new Date(),
  } });
  return { version: result.version, framework: result.framework, metrics: result.metrics, targetSource: result.targetSource };
}
