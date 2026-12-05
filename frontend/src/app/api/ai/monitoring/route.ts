import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { readQuery, success, withAuthenticatedUser } from "@/lib/api/http";

const monitoringQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

const metricsSchema = z.object({
  requestsTotal: z.number(),
  errorsTotal: z.number(),
  errorRate: z.number(),
  avgLatencyMs: z.number(),
  routes: z.record(
    z.string(),
    z.object({
      count: z.number(),
      errors: z.number(),
      avgLatencyMs: z.number(),
    }),
  ),
});

const historySchema = z.object({
  items: z.array(z.object({
    route: z.string(),
    duration_ms: z.number(),
    ok: z.boolean(),
    timestamp: z.number(),
    detail: z.string().nullable().optional(),
  })),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async () => {
    const { limit } = readQuery(request, monitoringQuerySchema);
    const [metrics, history] = await Promise.all([
      callAIEngine("/api/monitoring/metrics", { method: "GET" }, metricsSchema),
      callAIEngine(`/api/monitoring/history?limit=${limit}`, { method: "GET" }, historySchema),
    ]);
    return success({ metrics, history });
  });
}