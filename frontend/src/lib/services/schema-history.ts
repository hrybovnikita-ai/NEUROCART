import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { emitPlatformEvent } from "@/lib/events/emit";
import { prisma } from "@/lib/prisma";
import { captureRecordRevision } from "@/lib/services/record-history";

export async function captureSchemaSnapshot(ownerId: string, label = "manual") {
  const tables = await prisma.$queryRaw<Array<{ table_name: string }>>`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `;
  const columns = await prisma.$queryRaw<
    Array<{ table_name: string; column_name: string; data_type: string }>
  >`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `;
  const schemaJson = { tables, columns, capturedAt: new Date().toISOString() };
  const checksum = createHash("sha256").update(JSON.stringify(schemaJson)).digest("hex");
  const snapshot = await prisma.schemaSnapshot.create({
    data: {
      ownerId,
      label,
      checksum,
      tableCount: tables.length,
      schemaJson: schemaJson as Prisma.InputJsonValue,
    },
  });
  await emitPlatformEvent(ownerId, "schema.snapshot", {
    snapshotId: snapshot.id,
    checksum,
    tableCount: tables.length,
  });
  await captureRecordRevision({
    ownerId,
    entityType: "schema",
    entityId: snapshot.id,
    action: "snapshot",
    snapshot: {
      label,
      checksum,
      tableCount: tables.length,
      capturedAt: schemaJson.capturedAt,
    },
  }).catch(() => undefined);
  return snapshot;
}

export async function listSchemaSnapshots(ownerId: string) {
  return prisma.schemaSnapshot.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      label: true,
      checksum: true,
      tableCount: true,
      createdAt: true,
    },
  });
}

export async function compareSchemaSnapshots(ownerId: string, leftId: string, rightId: string) {
  const [left, right] = await Promise.all([
    prisma.schemaSnapshot.findFirst({ where: { id: leftId, ownerId } }),
    prisma.schemaSnapshot.findFirst({ where: { id: rightId, ownerId } }),
  ]);
  if (!left || !right) throw new Error("Snapshot not found");
  return {
    left: { id: left.id, checksum: left.checksum, tableCount: left.tableCount, createdAt: left.createdAt },
    right: { id: right.id, checksum: right.checksum, tableCount: right.tableCount, createdAt: right.createdAt },
    identical: left.checksum === right.checksum,
  };
}
