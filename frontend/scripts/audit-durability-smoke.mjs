/**
 * Additive durability smoke — creates isolated audit rows, verifies readback, then removes only those rows.
 * Never resets databases and never touches unrelated owner data.
 */
import { config } from "dotenv";
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

config({ path: ".env.local", quiet: true });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: url });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const marker = `audit-${Date.now()}-${randomBytes(4).toString("hex")}`;

try {
  const owner = await prisma.user.findFirst({ select: { id: true } });
  if (!owner) throw new Error("No user available for durability smoke");

  const payload = Buffer.from(`name,sku\n${marker},SKU-1\n`, "utf8");
  const checksum = createHash("sha256").update(payload).digest("hex");
  const file = await prisma.fileAsset.create({
    data: {
      ownerId: owner.id,
      name: `${marker}.csv`,
      mimeType: "text/csv",
      sizeBytes: payload.length,
      checksum,
      category: "audit",
      storagePath: `db://${marker}`,
      contentBytes: payload,
      metadata: { durable: "postgres", audit: true },
    },
  });

  const read = await prisma.fileAsset.findUnique({
    where: { id: file.id },
    select: { contentBytes: true, checksum: true },
  });
  if (!read?.contentBytes?.length) throw new Error("contentBytes missing after insert");
  const roundTrip = createHash("sha256").update(Buffer.from(read.contentBytes)).digest("hex");
  if (roundTrip !== checksum) throw new Error("checksum mismatch");

  const revision = await prisma.recordRevision.create({
    data: {
      ownerId: owner.id,
      entityType: "file",
      entityId: file.id,
      revision: 1,
      action: "audit",
      snapshot: { marker, checksum },
      actorId: owner.id,
    },
  });

  const listed = await prisma.recordRevision.findMany({
    where: { ownerId: owner.id, entityType: "file", entityId: file.id },
  });
  if (listed.length !== 1 || listed[0].id !== revision.id) {
    throw new Error("record revision list failed");
  }

  await prisma.recordRevision.delete({ where: { id: revision.id } });
  await prisma.fileAsset.delete({ where: { id: file.id } });

  console.log(
    JSON.stringify({
      ok: true,
      ownerId: owner.id,
      fileId: file.id,
      revisionId: revision.id,
      bytes: payload.length,
      source: "postgres-contentBytes",
    }),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
} finally {
  await prisma.$disconnect();
  await pool.end();
}
