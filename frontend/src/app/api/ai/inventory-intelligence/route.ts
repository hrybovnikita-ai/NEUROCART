import { success, withAuthenticatedUser } from "@/lib/api/http";
import { getInventoryIntelligence } from "@/lib/services/inventory-intelligence";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => success(await getInventoryIntelligence(ownerId)));
}