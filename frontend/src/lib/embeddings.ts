import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const MODEL = "local-hash-v1";
const DIMENSIONS = 32;

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter(Boolean);
}

/** Deterministic local embedding (no paid APIs). Compatible with JSON storage and optional pgvector hosts. */
export function embedText(text: string, dimensions = DIMENSIONS): number[] {
  const vector = Array.from({ length: dimensions }, () => 0);
  for (const token of tokenize(text)) {
    const digest = createHash("sha256").update(token).digest();
    const index = digest.readUInt16BE(0) % dimensions;
    const sign = digest[2]! % 2 === 0 ? 1 : -1;
    vector[index] += sign;
  }
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vector.map((value) => Number((value / norm).toFixed(6)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let left = 0;
  let right = 0;
  for (let i = 0; i < n; i += 1) {
    dot += a[i]! * b[i]!;
    left += a[i]! * a[i]!;
    right += b[i]! * b[i]!;
  }
  if (left <= 0 || right <= 0) return 0;
  return dot / Math.sqrt(left * right);
}

export async function upsertProductEmbedding(ownerId: string, product: {
  id: string;
  name: string;
  sku: string;
  category: string;
  description?: string | null;
}) {
  const embedding = embedText([product.name, product.sku, product.category, product.description ?? ""].join(" "));
  return prisma.productEmbedding.upsert({
    where: {
      ownerId_productId_model: { ownerId, productId: product.id, model: MODEL },
    },
    create: {
      ownerId,
      productId: product.id,
      model: MODEL,
      dimensions: embedding.length,
      embedding,
      updatedAt: new Date(),
    },
    update: {
      dimensions: embedding.length,
      embedding,
      updatedAt: new Date(),
    },
  });
}

export async function semanticProductSearch(ownerId: string, query: string, limit = 8) {
  const queryVector = embedText(query);
  const rows = await prisma.productEmbedding.findMany({
    where: { ownerId, model: MODEL },
    take: 500,
    select: {
      productId: true,
      embedding: true,
      product: { select: { id: true, name: true, sku: true, category: true, price: true, stock: true } },
    },
  });
  return rows
    .map((row) => {
      const embedding = Array.isArray(row.embedding)
        ? (row.embedding as number[])
        : [];
      return {
        ...row.product,
        score: Number((cosineSimilarity(queryVector, embedding) * 100).toFixed(2)),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(Math.max(limit, 1), 50));
}

export async function rebuildOwnerEmbeddings(ownerId: string) {
  const products = await prisma.product.findMany({
    where: { ownerId, isActive: true },
    select: { id: true, name: true, sku: true, category: true, description: true },
    take: 1_000,
  });
  for (const product of products) {
    await upsertProductEmbedding(ownerId, product);
  }
  return { model: MODEL, dimensions: DIMENSIONS, count: products.length };
}

export function pgvectorAvailabilityNote(): string {
  return "Embeddings are stored as JSON float arrays for local Docker PostgreSQL and Prisma Postgres compatibility. When a host provides the pgvector extension, the same vectors can be promoted to vector columns without changing the application API.";
}

export type EmbeddingJson = Prisma.JsonValue;
