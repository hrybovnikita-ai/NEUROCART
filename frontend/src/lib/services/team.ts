import { createHash, randomBytes } from "node:crypto";
import { ApiError } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "workspace";
}

export async function ensureOwnerWorkspace(ownerId: string, ownerName: string, ownerEmail: string) {
  const existing = await prisma.workspace.findFirst({ where: { ownerId }, orderBy: { createdAt: "asc" } });
  if (existing) {
    await prisma.workspaceMember.upsert({
      where: { workspaceId_email: { workspaceId: existing.id, email: ownerEmail.toLowerCase() } },
      create: {
        workspaceId: existing.id,
        email: ownerEmail.toLowerCase(),
        userId: ownerId,
        role: "ADMIN",
        status: "active",
        updatedAt: new Date(),
      },
      update: { userId: ownerId, role: "ADMIN", status: "active" },
    });
    return existing;
  }
  const base = slugify(ownerName || "workspace");
  const slug = `${base}-${createHash("sha256").update(ownerId).digest("hex").slice(0, 8)}`;
  return prisma.workspace.create({
    data: {
      name: `${ownerName || "NEUROCART"} Workspace`,
      slug,
      ownerId,
      updatedAt: new Date(),
      members: {
        create: {
          email: ownerEmail.toLowerCase(),
          userId: ownerId,
          role: "ADMIN",
          status: "active",
          updatedAt: new Date(),
        },
      },
    },
  });
}

export async function listTeam(ownerId: string) {
  const user = await prisma.user.findUnique({ where: { id: ownerId }, select: { name: true, email: true } });
  if (!user) throw new ApiError(404, "not_found", "User was not found.");
  const workspace = await ensureOwnerWorkspace(ownerId, user.name, user.email);
  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { createdAt: "asc" },
  });
  return {
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      ownerId: workspace.ownerId,
    },
    members: members.map((member) => ({
      id: member.id,
      email: member.email,
      role: member.role,
      status: member.status,
      userId: member.userId,
      createdAt: member.createdAt.toISOString(),
    })),
  };
}

export async function inviteMember(ownerId: string, email: string, role: "VIEWER" | "EDITOR" | "ADMIN" = "VIEWER") {
  const team = await listTeam(ownerId);
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) throw new ApiError(400, "invalid_email", "A valid email is required.");
  if (normalized === (await prisma.user.findUnique({ where: { id: ownerId }, select: { email: true } }))?.email.toLowerCase()) {
    throw new ApiError(400, "invalid_member", "You already own this workspace.");
  }
  const token = randomBytes(24).toString("hex");
  const existingUser = await prisma.user.findUnique({ where: { email: normalized }, select: { id: true } });
  const member = await prisma.workspaceMember.upsert({
    where: { workspaceId_email: { workspaceId: team.workspace.id, email: normalized } },
    create: {
      workspaceId: team.workspace.id,
      email: normalized,
      userId: existingUser?.id ?? null,
      role,
      status: "pending",
      inviteToken: token,
      updatedAt: new Date(),
    },
    update: {
      role,
      status: "pending",
      inviteToken: token,
      userId: existingUser?.id ?? null,
    },
  });
  return {
    id: member.id,
    email: member.email,
    role: member.role,
    status: member.status,
    inviteToken: member.inviteToken,
  };
}

export async function acceptInvite(userId: string, email: string, token: string) {
  const invite = await prisma.workspaceMember.findFirst({
    where: { inviteToken: token, status: "pending" },
  });
  if (!invite) throw new ApiError(404, "not_found", "Invite was not found.");
  if (invite.email.toLowerCase() !== email.toLowerCase()) {
    throw new ApiError(403, "forbidden", "Invite email does not match the signed-in account.");
  }
  const updated = await prisma.workspaceMember.update({
    where: { id: invite.id },
    data: { status: "active", userId, inviteToken: null },
  });
  return { id: updated.id, workspaceId: updated.workspaceId, role: updated.role, status: updated.status };
}

export async function removeMember(ownerId: string, memberId: string) {
  const team = await listTeam(ownerId);
  const member = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId: team.workspace.id },
  });
  if (!member) throw new ApiError(404, "not_found", "Member was not found.");
  if (member.userId === ownerId) throw new ApiError(400, "invalid_member", "Cannot remove the workspace owner.");
  await prisma.workspaceMember.delete({ where: { id: memberId } });
  return { removed: true, id: memberId };
}
