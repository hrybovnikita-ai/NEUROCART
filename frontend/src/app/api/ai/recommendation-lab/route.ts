import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import {
  recommendationLabOverview,
  runRecommendationLabProbe,
} from "@/lib/services/recommendation-lab";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    return success(await recommendationLabOverview(ownerId));
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        name: z.string().trim().min(2).max(80),
        topK: z.number().int().min(1).max(50).optional(),
        notes: z.string().max(500).optional(),
      }),
    );
    return success(await runRecommendationLabProbe(ownerId, body), 201);
  });
}
