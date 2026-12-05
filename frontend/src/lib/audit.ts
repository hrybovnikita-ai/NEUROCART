import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { log } from "@/lib/logging";

export async function writeAuditLog(input: {
  ownerId?: string | null;
  actorId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Prisma.InputJsonValue;
}) {
  try {
    return await prisma.auditLog.create({
      data: {
        ownerId: input.ownerId ?? null,
        actorId: input.actorId ?? null,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        metadata: input.metadata ?? Prisma.JsonNull,
      },
      select: { id: true, createdAt: true },
    });
  } catch (error) {
    log.error("audit_log_failed", {
      action: input.action,
      resource: input.resource,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}
