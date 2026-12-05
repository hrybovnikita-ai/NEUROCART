import { success, withAuthenticatedUser } from "@/lib/api/http";
import { getSystemMonitoringDashboard } from "@/lib/services/monitoring-dashboard";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const dashboard = await getSystemMonitoringDashboard(ownerId);
    return success(dashboard);
  });
}
