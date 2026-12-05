import { readQuery, success, withAuthenticatedUser } from "@/lib/api/http";
import { predictionListSchema } from "@/lib/api/schemas";
import { listAiPredictions } from "@/lib/services/workspace";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, predictionListSchema);
    return success(await listAiPredictions(ownerId, query));
  });
}
