import { success, withAuthenticatedUser } from "@/lib/api/http";
import { getInventory } from "@/lib/services/workspace";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => success(await getInventory(ownerId)));
}
