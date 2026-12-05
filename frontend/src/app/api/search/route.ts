import { success, withAuthenticatedUser } from "@/lib/api/http";
import { advancedSearch, searchCapabilities } from "@/lib/services/search-engine";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    const limit = Number(url.searchParams.get("limit") ?? 20);
    const [results, capabilities] = await Promise.all([
      advancedSearch(ownerId, q, limit),
      searchCapabilities(),
    ]);
    return success({ ...results, capabilities });
  });
}
