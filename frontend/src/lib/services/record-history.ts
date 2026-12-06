import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/http";
import { emitPlatformEvent } from "@/lib/events/emit";
import { prisma } from "@/lib/prisma";

const ENTITY_TYPES = ["product", "order", "customer", "file", "schema"] as const;
export type RecordEntityType = (typeof ENTITY_TYPES)[number];

function assertEntityType(value: string): RecordEntityType {
  if (!ENTITY_TYPES.includes(value as RecordEntityType)) {
    throw new ApiError(400, "validation_error", "Unsupported entity type.");
  }
  return value as RecordEntityType;
}

export async function captureRecordRevision(input: {
  ownerId: string;
  entityType: string;
  entityId: string;
  snapshot: Prisma.InputJsonValue;
  action?: string;
  actorId?: string | null;
}) {
  const entityType = assertEntityType(input.entityType);
  const latest = await prisma.recordRevision.findFirst({
    where: {
      ownerId: input.ownerId,
      entityType,
      entityId: input.entityId,
    },
    orderBy: { revision: "desc" },
    select: { revision: true },
  });
  const revision = (latest?.revision ?? 0) + 1;
  const row = await prisma.recordRevision.create({
    data: {
      ownerId: input.ownerId,
      entityType,
      entityId: input.entityId,
      revision,
      action: input.action ?? "update",
      snapshot: input.snapshot,
      actorId: input.actorId ?? input.ownerId,
    },
  });
  await emitPlatformEvent(input.ownerId, "record.revision", {
    entityType,
    entityId: input.entityId,
    revision,
    action: row.action,
  }).catch(() => undefined);
  return row;
}

export async function listRecordRevisions(
  ownerId: string,
  entityType: string,
  entityId: string,
  limit = 50,
) {
  const type = assertEntityType(entityType);
  return prisma.recordRevision.findMany({
    where: { ownerId, entityType: type, entityId },
    orderBy: { revision: "desc" },
    take: Math.min(100, Math.max(1, limit)),
    select: {
      id: true,
      entityType: true,
      entityId: true,
      revision: true,
      action: true,
      snapshot: true,
      actorId: true,
      createdAt: true,
    },
  });
}

export async function getRecordRevision(ownerId: string, id: string) {
  const row = await prisma.recordRevision.findFirst({ where: { id, ownerId } });
  if (!row) throw new ApiError(404, "not_found", "Revision not found.");
  return row;
}

export async function compareRecordRevisions(ownerId: string, leftId: string, rightId: string) {
  const [left, right] = await Promise.all([
    prisma.recordRevision.findFirst({ where: { id: leftId, ownerId } }),
    prisma.recordRevision.findFirst({ where: { id: rightId, ownerId } }),
  ]);
  if (!left || !right) throw new ApiError(404, "not_found", "Revision not found.");
  if (left.entityType !== right.entityType || left.entityId !== right.entityId) {
    throw new ApiError(400, "validation_error", "Revisions must belong to the same entity.");
  }
  return {
    left: {
      id: left.id,
      revision: left.revision,
      action: left.action,
      snapshot: left.snapshot,
      createdAt: left.createdAt,
    },
    right: {
      id: right.id,
      revision: right.revision,
      action: right.action,
      snapshot: right.snapshot,
      createdAt: right.createdAt,
    },
    identical: JSON.stringify(left.snapshot) === JSON.stringify(right.snapshot),
  };
}
