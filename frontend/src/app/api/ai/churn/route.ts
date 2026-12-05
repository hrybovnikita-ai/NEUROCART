import { success, withAuthenticatedUser } from "@/lib/api/http";
import { runChurnPrediction } from "@/lib/services/churn";

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const result = await runChurnPrediction(ownerId);
    return success(result);
  });
}
