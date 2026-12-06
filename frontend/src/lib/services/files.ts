import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile, unlink, readFile } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { emitPlatformEvent } from "@/lib/events/emit";
import { prisma } from "@/lib/prisma";
import { getOrCreateQuota } from "@/lib/services/resources";

const ALLOWED = new Set([
  "text/csv",
  "application/json",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const storeSchema = z.object({
  name: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(3).max(120),
  contentBase64: z.string().min(1).max(70_000_000),
  category: z.string().trim().min(2).max(40).default("upload"),
});

function storageRoot() {
  return path.join(process.cwd(), ".local", "files");
}

export async function listFiles(ownerId: string) {
  return prisma.fileAsset.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      mimeType: true,
      sizeBytes: true,
      checksum: true,
      category: true,
      storagePath: true,
      metadata: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function storeFile(ownerId: string, input: unknown) {
  const data = storeSchema.parse(input);
  if (!ALLOWED.has(data.mimeType)) {
    throw new ApiError(400, "unsupported_type", "File type is not allowed.");
  }
  const buffer = Buffer.from(data.contentBase64, "base64");
  if (!buffer.length) throw new ApiError(400, "empty_file", "File content is empty.");
  const quota = await getOrCreateQuota(ownerId);
  const used = await prisma.fileAsset.aggregate({
    where: { ownerId },
    _sum: { sizeBytes: true },
  });
  const nextTotal = (used._sum.sizeBytes ?? 0) + buffer.length;
  if (nextTotal > quota.maxFileBytes) {
    throw new ApiError(409, "quota_exceeded", "File storage quota exceeded.");
  }
  const checksum = createHash("sha256").update(buffer).digest("hex");
  const existing = await prisma.fileAsset.findFirst({
    where: { ownerId, checksum },
    select: {
      id: true,
      name: true,
      mimeType: true,
      sizeBytes: true,
      checksum: true,
      category: true,
      storagePath: true,
      metadata: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (existing) return existing;

  // Local cache for same-host speed; Postgres BYTEA is the durable cross-device source of truth.
  const dir = path.join(storageRoot(), ownerId);
  await mkdir(dir, { recursive: true });
  const fileName = `${Date.now()}-${randomBytes(6).toString("hex")}-${data.name.replace(/[^\w.-]+/g, "_")}`;
  const storagePath = path.join(dir, fileName);
  await writeFile(storagePath, buffer).catch(() => undefined);

  const asset = await prisma.fileAsset.create({
    data: {
      ownerId,
      name: data.name,
      mimeType: data.mimeType,
      sizeBytes: buffer.length,
      checksum,
      category: data.category,
      storagePath: storagePath || `db://${checksum}`,
      contentBytes: buffer,
      metadata: {
        originalName: data.name,
        durable: "postgres",
      } as Prisma.InputJsonValue,
    },
    select: {
      id: true,
      name: true,
      mimeType: true,
      sizeBytes: true,
      checksum: true,
      category: true,
      storagePath: true,
      metadata: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  await emitPlatformEvent(ownerId, "file.uploaded", {
    fileId: asset.id,
    sizeBytes: asset.sizeBytes,
    mimeType: asset.mimeType,
  });
  return asset;
}

export async function readFileContent(ownerId: string, id: string) {
  const asset = await prisma.fileAsset.findFirst({
    where: { id, ownerId },
    select: {
      id: true,
      name: true,
      mimeType: true,
      sizeBytes: true,
      checksum: true,
      contentBytes: true,
      storagePath: true,
    },
  });
  if (!asset) throw new ApiError(404, "not_found", "File not found.");

  if (asset.contentBytes && asset.contentBytes.length > 0) {
    return {
      id: asset.id,
      name: asset.name,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
      checksum: asset.checksum,
      contentBase64: Buffer.from(asset.contentBytes).toString("base64"),
      source: "postgres" as const,
    };
  }

  try {
    const local = await readFile(asset.storagePath);
    // Backfill durable bytes so future devices can read without local disk.
    await prisma.fileAsset.update({
      where: { id: asset.id },
      data: { contentBytes: local },
    }).catch(() => undefined);
    return {
      id: asset.id,
      name: asset.name,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
      checksum: asset.checksum,
      contentBase64: local.toString("base64"),
      source: "local-backfill" as const,
    };
  } catch {
    throw new ApiError(404, "content_missing", "File bytes are unavailable on this device.");
  }
}

export async function deleteFile(ownerId: string, id: string) {
  const asset = await prisma.fileAsset.findFirst({ where: { id, ownerId } });
  if (!asset) throw new ApiError(404, "not_found", "File not found.");
  await unlink(asset.storagePath).catch(() => undefined);
  await prisma.fileAsset.delete({ where: { id } });
  await emitPlatformEvent(ownerId, "file.deleted", { fileId: id });
  return { ok: true };
}
