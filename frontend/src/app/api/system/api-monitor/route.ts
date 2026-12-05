import { success, withAuthenticatedUser } from "@/lib/api/http";
import { apiMonitorSummary } from "@/lib/api-monitor";
import { cacheStats } from "@/lib/cache";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async () =>
    success({
      api: apiMonitorSummary(),
      cache: cacheStats(),
    }),
  );
}
