import { z } from "zod";
import { readQuery, success, withAuthenticatedUser } from "@/lib/api/http";
import { listExecutions } from "@/lib/services/ai-platform";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { limit } = readQuery(request, querySchema);
    const items = await listExecutions(ownerId, limit);
    return success({
      items: items.map((item) => ({
        id: item.id,
        route: item.route,
        modelKey: item.modelKey,
        ok: item.ok,
        latencyMs: item.latencyMs,
        detail: item.detail,
        metrics: item.metrics,
        createdAt: item.createdAt.toISOString(),
      })),
    });
  });
}