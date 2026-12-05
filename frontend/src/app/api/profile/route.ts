import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { profileUpdateSchema } from "@/lib/api/schemas";
import { getProfile, updateProfile } from "@/lib/services/workspace";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => success(await getProfile(ownerId)));
}

export function PATCH(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, profileUpdateSchema);
    return success(await updateProfile(ownerId, body));
  });
}
