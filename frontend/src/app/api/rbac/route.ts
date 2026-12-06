import { success, withAuthenticatedUser } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { normalizeRole, permissionsForRole } from "@/lib/rbac";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const user = await prisma.user.findUnique({
      where: { id: ownerId },
      select: { id: true, email: true, role: true },
    });
    const role = normalizeRole(user?.role);
    return success({
      userId: ownerId,
      email: user?.email ?? null,
      role,
      permissions: permissionsForRole(role),
    });
  });
}
