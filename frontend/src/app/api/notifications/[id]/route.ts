import { success, withAuthenticatedUser } from "@/lib/api/http";
import { markNotificationRead } from "@/lib/services/workspace";

export function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await context.params;
    return success(await markNotificationRead(ownerId, id));
  });
}
