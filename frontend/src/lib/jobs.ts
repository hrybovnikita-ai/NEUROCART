import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { log } from "@/lib/logging";
import { enqueueBullJob, ensureBullWorker, registerBullHandler } from "@/lib/queue";

type JobHandler = (job: {
  id: string;
  ownerId: string;
  kind: string;
  payload: Prisma.JsonValue | null;
}) => Promise<Prisma.InputJsonValue | void>;

const handlers = new Map<string, JobHandler>();
const inflight = new Set<string>();
const MAX_ATTEMPTS = 5;
let bullWired = false;

export function registerJobHandler(kind: string, handler: JobHandler) {
  handlers.set(kind, handler);
}

async function wireBullBridge() {
  if (bullWired) return;
  bullWired = true;
  registerBullHandler("background.process", async (data) => {
    const jobId = typeof data.jobId === "string" ? data.jobId : null;
    if (!jobId) return;
    await processJob(jobId, { fromQueue: true });
  });
  await ensureBullWorker();
}

export async function enqueueJob(
  ownerId: string,
  kind: string,
  payload?: Prisma.InputJsonValue,
) {
  await wireBullBridge();
  const job = await prisma.backgroundJob.create({
    data: {
      ownerId,
      kind,
      payload: payload ?? Prisma.JsonNull,
      status: "QUEUED",
      updatedAt: new Date(),
    },
  });

  const queued = await enqueueBullJob(
    "background.process",
    { jobId: job.id, ownerId, kind },
    { attempts: MAX_ATTEMPTS, backoff: { type: "exponential", delay: 2_000 } },
  );
  // PostgreSQL remains the durable source of truth if the optional broker is down.
  if (!queued) log.info("job_waiting_for_worker", { jobId: job.id });
  return job;
}

export async function listJobs(ownerId: string, limit = 20) {
  return prisma.backgroundJob.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
  });
}

export async function processJob(jobId: string, options?: { fromQueue?: boolean }) {
  if (inflight.has(jobId)) return;
  inflight.add(jobId);
  try {
    const job = await prisma.backgroundJob.findUnique({ where: { id: jobId } });
    if (!job) return;
    if (job.status === "SUCCEEDED" || job.status === "CANCELLED" || job.status === "RUNNING") return;
    if (job.status === "FAILED" && job.attempts >= MAX_ATTEMPTS) return;

    const handler = handlers.get(job.kind);
    if (!handler) {
      await prisma.backgroundJob.update({
        where: { id: jobId },
        data: {
          status: "FAILED",
          attempts: MAX_ATTEMPTS,
          error: `No handler registered for job kind "${job.kind}".`,
          finishedAt: new Date(),
          updatedAt: new Date(),
        },
      });
      return;
    }

    const claimed = await prisma.backgroundJob.updateMany({
      where: { id: jobId, status: { in: ["QUEUED", "FAILED"] }, attempts: job.attempts },
      data: {
        status: "RUNNING",
        attempts: { increment: 1 },
        startedAt: new Date(),
        updatedAt: new Date(),
      },
    });
    if (claimed.count !== 1) return;

    const result = await handler({
      id: job.id,
      ownerId: job.ownerId,
      kind: job.kind,
      payload: job.payload,
    });

    await prisma.backgroundJob.update({
      where: { id: jobId },
      data: {
        status: "SUCCEEDED",
        result: result ?? Prisma.JsonNull,
        finishedAt: new Date(),
        updatedAt: new Date(),
      },
    });
  } catch (error) {
    const message = "Job failed. Check the service status and retry.";
    log.error("background_job_failed", { jobId, error: message });
    const current = await prisma.backgroundJob.findUnique({ where: { id: jobId } });
    const attempts = current?.attempts ?? 1;
    const retryable = attempts < MAX_ATTEMPTS;
    await prisma.backgroundJob
      .update({
        where: { id: jobId },
        data: {
          status: retryable ? "QUEUED" : "FAILED",
          error: message,
          finishedAt: retryable ? null : new Date(),
          updatedAt: new Date(),
        },
      })
      .catch(() => undefined);

    if (retryable && options?.fromQueue) {
      throw error;
    }
  } finally {
    inflight.delete(jobId);
  }
}

export async function startJobWorker() {
  await wireBullBridge();
}

export async function recoverJobs() {
  // At-least-once recovery: handlers must make external side effects idempotent.
  await prisma.backgroundJob.updateMany({
    where: { status: "RUNNING", updatedAt: { lt: new Date(Date.now() - 30 * 60_000) } },
    data: { status: "QUEUED", error: "Worker lease expired; queued for recovery." },
  });
  const pending = await prisma.backgroundJob.findMany({
    where: { status: { in: ["QUEUED", "FAILED"] }, attempts: { lt: MAX_ATTEMPTS }, updatedAt: { lt: new Date(Date.now() - 10_000) } },
    orderBy: { createdAt: "asc" }, take: 10,
  });
  for (const job of pending) await processJob(job.id);
}
