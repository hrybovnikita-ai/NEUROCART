import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { getOnboarding, updateOnboarding } from "@/lib/services/onboarding";

const patchSchema = z
  .object({
    step: z.string().trim().min(1).max(64).optional(),
    completed: z.boolean().optional(),
    checklist: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
    dismiss: z.boolean().optional(),
  })
  .strict();

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => success(await getOnboarding(ownerId)));
}

export function PATCH(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, patchSchema);
    return success(await updateOnboarding(ownerId, body));
  });
}
