import { z } from "zod";
import { auth } from "@/lib/auth";
import { ApiError, readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import {
  listAccountSessions,
  revokeAccountSession,
  revokeOtherAccountSessions,
} from "@/lib/services/workspace";

const revokeSchema = z
  .object({
    action: z.enum(["revoke", "revoke_others"]),
    sessionId: z.string().min(1).max(100).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.action === "revoke" && !value.sessionId) {
      ctx.addIssue({ code: "custom", message: "sessionId is required to revoke one session.", path: ["sessionId"] });
    }
  });

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const session = await auth.api.getSession({
      headers: request.headers,
      query: { disableCookieCache: true },
    });
    return success(await listAccountSessions(ownerId, session?.session.token));
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, revokeSchema);
    const session = await auth.api.getSession({
      headers: request.headers,
      query: { disableCookieCache: true },
    });
    if (!session?.session.token) throw new ApiError(401, "unauthorized", "Sign in is required.");

    if (body.action === "revoke_others") {
      return success(await revokeOtherAccountSessions(ownerId, session.session.token));
    }

    if (body.sessionId === session.session.id) {
      throw new ApiError(400, "invalid_session", "Use Sign Out to end the current session.");
    }
    return success(await revokeAccountSession(ownerId, body.sessionId!));
  });
}
