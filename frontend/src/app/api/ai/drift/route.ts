import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { checkDrift, listDriftBaselines, upsertDriftBaseline } from "@/lib/services/drift";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const items = await listDriftBaselines(ownerId);
    return success({ items });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        action: z.enum(["baseline", "check"]).default("baseline"),
        modelKey: z.string(),
        version: z.string(),
        metricName: z.string(),
        baselineValue: z.number().optional(),
        currentValue: z.number().optional(),
        threshold: z.number().optional(),
        sampleSize: z.number().optional(),
      }),
    );
    if (body.action === "check") {
      return success(await checkDrift(ownerId, body));
    }
    return success({ baseline: await upsertDriftBaseline(ownerId, body) }, 201);
  });
}
