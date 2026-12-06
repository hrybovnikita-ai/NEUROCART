import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { dispatchWebhookEvent } from "@/lib/services/webhooks";

function backupDir() {
  return resolve(process.cwd(), ".local", "backups");
}

export async function createLogicalBackup(ownerId: string, target: "local" | "workspace" = "workspace") {
  const [products, customers, orders, datasets] = await Promise.all([
    prisma.product.findMany({ where: { ownerId }, take: 10_000 }),
    prisma.customer.findMany({ where: { ownerId }, take: 10_000 }),
    prisma.order.findMany({
      where: { ownerId },
      take: 10_000,
      include: { items: true },
    }),
    prisma.dataset.findMany({ where: { ownerId }, take: 2_000 }),
  ]);

  const payload = {
    version: 1,
    target,
    ownerId,
    capturedAt: new Date().toISOString(),
    counts: {
      products: products.length,
      customers: customers.length,
      orders: orders.length,
      datasets: datasets.length,
    },
    products: products.map((row) => ({
      name: row.name,
      sku: row.sku,
      category: row.category,
      price: Number(row.price),
      stock: row.stock,
      description: row.description,
      isActive: row.isActive,
    })),
    customers: customers.map((row) => ({
      name: row.name,
      email: row.email,
      phone: row.phone,
      company: row.company,
    })),
    orders: orders.map((row) => ({
      orderNumber: row.orderNumber,
      status: row.status,
      total: Number(row.total),
      currency: row.currency,
      orderedAt: row.orderedAt.toISOString(),
      customerId: row.customerId,
      items: row.items.map((item) => ({
        sku: item.sku,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      })),
    })),
    datasets,
  };

  const body = Buffer.from(JSON.stringify(payload, null, 2), "utf8");
  const checksum = createHash("sha256").update(body).digest("hex");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const fileName = `${target}-logical-${stamp}.json`;
  const dir = backupDir();
  await mkdir(dir, { recursive: true });
  const filePath = resolve(dir, fileName);
  await writeFile(filePath, body);

  const record = await prisma.backupRecord.create({
    data: {
      ownerId,
      target,
      kind: "logical",
      status: "succeeded",
      fileName,
      byteSize: body.byteLength,
      checksum,
      detail: `products=${products.length};customers=${customers.length};orders=${orders.length}`,
    },
  });

  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "backup.create",
    resource: "BackupRecord",
    resourceId: record.id,
    metadata: { fileName, checksum, kind: "logical" },
  });
  void dispatchWebhookEvent(ownerId, "backup.completed", {
    backupId: record.id,
    fileName,
    checksum,
  });

  return {
    id: record.id,
    fileName,
    byteSize: body.byteLength,
    checksum,
    path: filePath,
    counts: payload.counts,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function verifyLatestBackup(ownerId: string) {
  const latest = await prisma.backupRecord.findFirst({
    where: { ownerId, status: "succeeded" },
    orderBy: { createdAt: "desc" },
  });
  if (!latest?.fileName || !latest.checksum) {
    return { ok: false, reason: "No successful backup record found." };
  }
  try {
    const filePath = resolve(backupDir(), latest.fileName);
    const body = await readFile(filePath);
    const checksum = createHash("sha256").update(body).digest("hex");
    const ok = checksum === latest.checksum;
    return {
      ok,
      fileName: latest.fileName,
      expectedChecksum: latest.checksum,
      actualChecksum: checksum,
      byteSize: body.byteLength,
      createdAt: latest.createdAt.toISOString(),
    };
  } catch (error) {
    return {
      ok: false,
      fileName: latest.fileName,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function listBackupFiles() {
  try {
    const files = await readdir(backupDir());
    return files.filter((name) => name.endsWith(".json")).slice(-20).reverse();
  } catch {
    return [];
  }
}

export async function listBackupRecords(ownerId: string) {
  const rows = await prisma.backupRecord.findMany({
    where: { OR: [{ ownerId }, { ownerId: null }] },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return rows.map((row) => ({
    id: row.id,
    target: row.target,
    kind: row.kind,
    status: row.status,
    fileName: row.fileName,
    byteSize: row.byteSize,
    checksum: row.checksum,
    detail: row.detail,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Isolated dry-run restore: verifies payload and returns a recovery plan without writing production data. */
export async function planBackupRestore(ownerId: string, fileName: string) {
  if (process.env.NEUROCART_ALLOW_BACKUP_RESTORE !== "1") {
    return {
      ok: false,
      mode: "blocked",
      reason: "Restore requires NEUROCART_ALLOW_BACKUP_RESTORE=1 in an isolated test environment.",
    };
  }
  const record = await prisma.backupRecord.findFirst({
    where: { ownerId, fileName, status: "succeeded" },
  });
  if (!record?.checksum) {
    return { ok: false, mode: "missing", reason: "Backup record was not found for this workspace." };
  }
  const filePath = resolve(backupDir(), fileName);
  const body = await readFile(filePath);
  const checksum = createHash("sha256").update(body).digest("hex");
  if (checksum !== record.checksum) {
    return { ok: false, mode: "corrupt", reason: "Checksum mismatch — restore aborted.", expected: record.checksum, actual: checksum };
  }
  const payload = JSON.parse(body.toString("utf8")) as {
    counts?: { products?: number; customers?: number; orders?: number; datasets?: number };
    ownerId?: string;
  };
  if (payload.ownerId && payload.ownerId !== ownerId) {
    return { ok: false, mode: "isolation", reason: "Backup owner does not match the signed-in workspace." };
  }
  return {
    ok: true,
    mode: "dry-run",
    fileName,
    checksum,
    counts: payload.counts ?? {},
    note: "Dry-run only. No production rows were mutated.",
  };
}
