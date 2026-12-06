import { z } from "zod";

/** Shared response envelopes used by contract tests. */
export const apiSuccessEnvelope = z.object({
  ok: z.literal(true).optional(),
  success: z.literal(true).optional(),
}).passthrough();

export const healthContract = z.object({
  status: z.string(),
});

export const qaSummaryContract = z.object({
  role: z.string(),
  permissions: z.array(z.string()),
  suites: z.record(z.string(), z.string()),
});

export const resourceSnapshotContract = z.object({
  limits: z.object({
    maxCpuPercent: z.number(),
    maxRamMb: z.number(),
    maxTrainJobs: z.number(),
    maxFileBytes: z.number(),
    maxScheduled: z.number(),
  }),
  usage: z.object({
    cpuPercent: z.number(),
    ramMb: z.number(),
    activeTrainJobs: z.number(),
    fileBytes: z.number(),
    scheduledTasks: z.number(),
  }),
  pressure: z.object({
    ok: z.boolean(),
    hits: z.array(z.string()),
  }),
  trainingAllowed: z.boolean(),
});

export const schedulerTaskContract = z.object({
  id: z.string(),
  name: z.string(),
  cron: z.string(),
  jobKind: z.string(),
  enabled: z.boolean(),
});

export function assertContract<T>(schema: z.ZodType<T>, value: unknown): T {
  return schema.parse(value);
}
