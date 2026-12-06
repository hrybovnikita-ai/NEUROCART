import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { acceptInvite, inviteMember, listTeam, removeMember } from "@/lib/services/team";
import { prisma } from "@/lib/prisma";

const mutateSchema = z
  .object({
    action: z.enum(["invite", "remove", "accept"]),
    email: z.string().email().optional(),
    role: z.enum(["VIEWER", "EDITOR", "ADMIN"]).optional(),
    memberId: z.string().min(1).optional(),
    token: z.string().min(10).optional(),
  })
  .strict();

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => success(await listTeam(ownerId)));
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, mutateSchema);
    if (body.action === "invite") {
      return success(await inviteMember(ownerId, body.email ?? "", body.role ?? "VIEWER"), 201);
    }
    if (body.action === "remove") {
      return success(await removeMember(ownerId, body.memberId ?? ""));
    }
    const user = await prisma.user.findUniqueOrThrow({ where: { id: ownerId }, select: { email: true } });
    return success(await acceptInvite(ownerId, user.email, body.token ?? ""));
  });
}
