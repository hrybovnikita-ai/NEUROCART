import { readQuery, success, withAuthenticatedUser } from "@/lib/api/http";
import { notificationListSchema } from "@/lib/api/schemas";
import { listNotifications, markAllNotificationsRead } from "@/lib/services/workspace";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, notificationListSchema);
    return success(await listNotifications(ownerId, query));
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    void request;
    return success(await markAllNotificationsRead(ownerId));
  });
}
