import { z } from "zod";
import { readQuery, success, withAuthenticatedUser } from "@/lib/api/http";
import type { DashboardRange } from "@/lib/dashboard-types";
import { getDashboardOverview } from "@/lib/services/dashboard";

const querySchema = z.object({
  range: z.enum(["7", "30", "90"]).optional(),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { range } = readQuery(request, querySchema);
    return success(await getDashboardOverview(ownerId, Number(range ?? "7") as DashboardRange));
  });
}
