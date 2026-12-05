import { z } from "zod";
import { withAuthenticatedUser, readJson, success } from "@/lib/api/http";
import { supervisedTrainingSchema, supervisedInferenceSchema } from "@/lib/supervised-schema";
import { callAIEngine } from "@/lib/ai-engine";
import { enqueueJob, registerJobHandler } from "@/lib/jobs";
import { runSupervisedTraining } from "@/lib/services/supervised";

registerJobHandler("ai.train.supervised", async job => runSupervisedTraining(job.ownerId, supervisedTrainingSchema.parse(job.payload)));

export function POST(request: Request) {
  return withAuthenticatedUser(request, async ownerId => {
    const input = await readJson(request, supervisedTrainingSchema);
    const job = await enqueueJob(ownerId, "ai.train.supervised", input);
    return success({ id: job.id, status: job.status }, 202);
  });
}

export function PUT(request: Request) {
  return withAuthenticatedUser(request, async ownerId => {
    const input = await readJson(request, supervisedInferenceSchema);
    const result = await callAIEngine("/inference/supervised", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }, z.object({ version: z.string(), framework: z.string(), predictions: z.array(z.number().finite()) }), 30_000, ownerId);
    return success(result);
  });
}
