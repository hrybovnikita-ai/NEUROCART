import { withAdminUser, success } from "@/lib/api/http";
import { writeAuditLog } from "@/lib/audit";
import { getDatabaseCenterOverview } from "@/lib/services/database-center";

export function GET(request: Request) {
  return withAdminUser(request, async (admin) => {
    const overview = await getDatabaseCenterOverview(admin);
    await writeAuditLog({
      ownerId: admin.id,
      actorId: admin.id,
      action: "database.overview.read",
      resource: "DatabaseCenter",
      ipAddress: request.headers.get("x-forwarded-for"),
      userAgent: request.headers.get("user-agent"),
    });
    return success(overview);
  });
}
