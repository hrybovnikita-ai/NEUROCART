import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { emitPlatformEvent } from "@/lib/events/emit";
import { enqueueJob } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { nextCronDate, validateCron } from "@/lib/scheduler/cron";
import { getOrCreateQuota } from "@/lib/services/resources";

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  cron: z.string().trim().min(9).max(64),
  jobKind: z.string().trim().min(3).max(80),
  payload: z.record(z.string(), z.unknown()).optional(),
  enabled: z.boolean().optional(),
});

export async function listScheduledTasks(ownerId: string) {
  return prisma.scheduledTask.findMany({
    where: { ownerId },
    orderBy: [{ enabled: "desc" }, { nextRunAt: "asc" }],
    take: 100,
  });
}

export async function createScheduledTask(ownerId: string, input: unknown) {
  const data = createSchema.parse(input);
  const cron = validateCron(data.cron);
  const quota = await getOrCreateQuota(ownerId);
  const count = await prisma.scheduledTask.count({ where: { ownerId } });
  if (count >= quota.maxScheduled) {
    throw new ApiError(409, "quota_exceeded", "Scheduled task limit reached for this account.");
  }
  const nextRunAt = nextCronDate(cron);
  const task = await prisma.scheduledTask.create({
    data: {
      ownerId,
      name: data.name,
      cron,
      jobKind: data.jobKind,
      payload: (data.payload ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      enabled: data.enabled ?? true,
      nextRunAt,
    },
  });
  return task;
}

export async function setScheduledTaskEnabled(ownerId: string, id: string, enabled: boolean) {
  const existing = await prisma.scheduledTask.findFirst({ where: { id, ownerId } });
  if (!existing) throw new ApiError(404, "not_found", "Scheduled task not found.");
  return prisma.scheduledTask.update({
    where: { id },
    data: {
      enabled,
      nextRunAt: enabled ? nextCronDate(existing.cron) : null,
    },
  });
}

export async function deleteScheduledTask(ownerId: string, id: string) {
  const existing = await prisma.scheduledTask.findFirst({ where: { id, ownerId } });
  if (!existing) throw new ApiError(404, "not_found", "Scheduled task not found.");
  await prisma.scheduledTask.delete({ where: { id } });
  return { ok: true };
}

/** Due-task tick — safe to call from worker; owner-scoped enqueue. */
export async function tickScheduledTasks(now = new Date()) {
  const due = await prisma.scheduledTask.findMany({
    where: { enabled: true, nextRunAt: { lte: now } },
    orderBy: { nextRunAt: "asc" },
    take: 50,
  });
  const fired = [];
  for (const task of due) {
    const job = await enqueueJob(task.ownerId, task.jobKind, task.payload ?? undefined);
    const nextRunAt = nextCronDate(task.cron, now);
    await prisma.scheduledTask.update({
      where: { id: task.id },
      data: { lastRunAt: now, lastJobId: job.id, nextRunAt },
    });
    await emitPlatformEvent(task.ownerId, "scheduler.fired", {
      taskId: task.id,
      jobId: job.id,
      jobKind: task.jobKind,
    });
    fired.push({ taskId: task.id, jobId: job.id });
  }
  return { fired: fired.length, items: fired };
}
