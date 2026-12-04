import { withAuthenticatedUser, readQuery, success } from "@/lib/api/http";
import { analyticsQuerySchema } from "@/lib/api/schemas";
import { getSalesAnalytics } from "@/lib/services/analytics";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, analyticsQuerySchema);
    return success(await getSalesAnalytics(ownerId, query));
  });
}
