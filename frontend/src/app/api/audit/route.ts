import { success, withAuthenticatedUser } from "@/lib/api/http";
import { auditLogStats, listAuditLogs } from "@/lib/services/audit-logs";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const url = new URL(request.url);
    const [items, stats] = await Promise.all([
      listAuditLogs(ownerId, {
        action: url.searchParams.get("action") ?? undefined,
        resource: url.searchParams.get("resource") ?? undefined,
        limit: Number(url.searchParams.get("limit") ?? 50),
        cursor: url.searchParams.get("cursor") ?? undefined,
      }),
      auditLogStats(ownerId),
    ]);
    return success({ ...items, stats });
  });
}
