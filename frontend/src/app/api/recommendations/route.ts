import { withAuthenticatedUser, readQuery, success } from "@/lib/api/http";
import { recommendationQuerySchema } from "@/lib/api/schemas";
import { getRecommendations } from "@/lib/services/recommendations";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, recommendationQuerySchema);
    return success(await getRecommendations(ownerId, query));
  });
}
