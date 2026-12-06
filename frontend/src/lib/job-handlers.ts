import { Prisma } from "@prisma/client";
import { registerJobHandler } from "@/lib/jobs";
import { runRecommendationTraining } from "@/lib/services/ai-platform";
import { runTrainingStudio } from "@/lib/services/training-studio";
import { log } from "@/lib/logging";
import { runSupervisedTraining } from "@/lib/services/supervised";
import { supervisedTrainingSchema } from "@/lib/supervised-schema";
import { tickScheduledTasks } from "@/lib/services/scheduler";

let registered = false;

export function ensureJobHandlers() {
  if (registered) return;
  registerJobHandler("ai.train.supervised", async job => runSupervisedTraining(job.ownerId, supervisedTrainingSchema.parse(job.payload)));
  registerJobHandler("ai.train.recommendations", async (job) => {
    log.info("job_started", { jobId: job.id, kind: job.kind, ownerId: job.ownerId });
    const { result, dataset } = await runRecommendationTraining(job.ownerId);
    return {
      model: result.model,
      metrics: result.metrics,
      datasetId: dataset.id,
      version: result.version ?? result.metrics.version,
    };
  });
  registerJobHandler("ai.train.churn", async (job) => {
    log.info("job_started", { jobId: job.id, kind: job.kind, ownerId: job.ownerId });
    const { experiment, result } = await runTrainingStudio(job.ownerId, {
      modelKey: "churn",
      name: "Queued churn training",
    });
  const metrics =
      experiment.metrics ??
      (typeof result === "object" && result !== null && "metrics" in result
        ? (result.metrics as Record<string, unknown>)
        : { status: "succeeded" });
    return {
      experimentId: experiment.id,
      modelKey: "churn",
      metrics,
    } as Prisma.InputJsonValue;
  });
  registerJobHandler("scheduler.tick", async () => {
    const result = await tickScheduledTasks();
    return result as Prisma.InputJsonValue;
  });
  registered = true;
}

ensureJobHandlers();
