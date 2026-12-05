import { z } from "zod";

export const systemHealthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  database: z.enum(["online", "offline"]),
  databaseTarget: z.enum(["local", "cloud", "unknown"]).optional(),
  connectionPoolSize: z.number().int().positive().optional(),
  aiEngine: z.enum(["online", "offline"]),
  models: z.object({
    recommendations: z.enum(["ready", "unavailable", "weights-download-on-first-use", "on-demand"]),
    visualSearch: z.enum(["ready", "unavailable", "weights-download-on-first-use", "on-demand"]),
    insights: z.enum(["ready", "unavailable", "weights-download-on-first-use", "on-demand"]).optional(),
    inventory: z.enum(["ready", "unavailable", "weights-download-on-first-use", "on-demand"]).optional(),
    monitoring: z.enum(["ready", "unavailable", "weights-download-on-first-use", "on-demand"]).optional(),
  }).nullable(),
  aiMonitoring: z.object({
    requestsTotal: z.number(),
    errorsTotal: z.number(),
    errorRate: z.number(),
    avgLatencyMs: z.number(),
  }).nullable().optional(),
  apiMonitoring: z.object({
    requestsTotal: z.number(),
    errorsTotal: z.number(),
    errorRate: z.number(),
  }).optional(),
  cache: z.object({
    size: z.number(),
    maxEntries: z.number(),
    hits: z.number().optional(),
    misses: z.number().optional(),
    hitRate: z.number().optional(),
    backend: z.enum(["memory", "redis"]).optional(),
    redis: z.string().optional(),
  }).optional(),
  checkedAt: z.string(),
});

export type SystemHealth = z.infer<typeof systemHealthSchema>;
