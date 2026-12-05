import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { settingsUpdateSchema } from "@/lib/api/schemas";
import { getSettings, updateSettings } from "@/lib/services/workspace";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => success(await getSettings(ownerId)));
}

export function PATCH(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, settingsUpdateSchema);
    return success(await updateSettings(ownerId, body));
  });
}
