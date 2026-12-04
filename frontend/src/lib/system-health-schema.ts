import { z } from "zod";

export const systemHealthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  database: z.enum(["online", "offline"]),
  aiEngine: z.enum(["online", "offline"]),
  models: z.object({
    recommendations: z.enum(["ready", "unavailable"]),
    visualSearch: z.enum(["ready", "weights-download-on-first-use"]),
  }).nullable(),
  checkedAt: z.string(),
});

export type SystemHealth = z.infer<typeof systemHealthSchema>;
