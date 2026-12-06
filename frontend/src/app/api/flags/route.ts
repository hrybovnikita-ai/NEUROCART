import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { evaluateFlag, listFeatureFlags, updateFeatureFlag } from "@/lib/services/feature-flags";

const patchSchema = z
  .object({
    key: z.string().trim().min(1).max(64),
    enabled: z.boolean().optional(),
    rolloutPct: z.number().int().min(0).max(100).optional(),
    description: z.string().trim().max(240).nullable().optional(),
  })
  .strict();

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const key = new URL(request.url).searchParams.get("key");
    if (key) return success(await evaluateFlag(ownerId, key));
    return success({ items: await listFeatureFlags(ownerId) });
  });
}

export function PATCH(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, patchSchema);
    return success(await updateFeatureFlag(ownerId, body.key, body));
  });
}
