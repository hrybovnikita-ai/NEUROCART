import { z } from "zod";
import { readJson, readQuery, success, withAuthenticatedUser } from "@/lib/api/http";
import { enqueueJob, listJobs } from "@/lib/jobs";
import { queueRecommendationTraining } from "@/lib/services/ai-platform";

const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const createSchema = z.object({
  kind: z.enum(["ai.train.recommendations"]),
}).strict();

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { limit } = readQuery(request, listSchema);
    const jobs = await listJobs(ownerId, limit);
    return success({
      items: jobs.map((job) => ({
        id: job.id,
        kind: job.kind,
        status: job.status,
        attempts: job.attempts,
        error: job.error,
        createdAt: job.createdAt.toISOString(),
        startedAt: job.startedAt?.toISOString() ?? null,
        finishedAt: job.finishedAt?.toISOString() ?? null,
      })),
    });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, createSchema);
    if (body.kind === "ai.train.recommendations") {
      const job = await queueRecommendationTraining(ownerId);
      return success({ id: job.id, kind: job.kind, status: job.status }, 202);
    }
    const job = await enqueueJob(ownerId, body.kind);
    return success({ id: job.id, kind: job.kind, status: job.status }, 202);
  });
}
