import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { clearAiHistory } from "@/lib/services/workspace";

const privacyActionSchema = z
  .object({
    action: z.enum(["clear_ai_history"]),
  })
  .strict();

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, privacyActionSchema);
    if (body.action === "clear_ai_history") {
      return success(await clearAiHistory(ownerId));
    }
    return success({ ok: true });
  });
}
