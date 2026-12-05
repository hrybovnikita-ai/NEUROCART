import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cacheGetOrSet } from "@/lib/cache";
import { cosineSimilarity, embedText } from "@/lib/embeddings";

export type SearchHit = {
  id: string;
  type: "product" | "customer" | "order";
  title: string;
  subtitle: string;
  score: number;
  mode: "fts" | "trgm" | "ilike" | "semantic";
};

async function ftsAvailable() {
  try {
    const rows = await prisma.$queryRaw<{ ok: boolean }[]>`
      SELECT to_tsvector('english', 'neurocart') IS NOT NULL AS ok
    `;
    return Boolean(rows[0]?.ok);
  } catch {
    return false;
  }
}

export async function advancedSearch(ownerId: string, query: string, limit = 20) {
  const q = query.trim();
  if (!q) return { query: q, engine: "idle", items: [] as SearchHit[] };
  const take = Math.min(Math.max(limit, 1), 50);

  return cacheGetOrSet(
    `search:${ownerId}:${q.toLowerCase()}:${take}`,
    8_000,
    async () => {
      const canFts = await ftsAvailable();
      const items: SearchHit[] = [];

      if (canFts) {
        try {
          const products = await prisma.$queryRaw<
            Array<{ id: string; name: string; sku: string; category: string; rank: number }>
          >`
            SELECT id, name, sku, category,
                   ts_rank(
                     to_tsvector('english', coalesce(name,'') || ' ' || coalesce(sku,'') || ' ' || coalesce(category,'') || ' ' || coalesce(description,'')),
                     plainto_tsquery('english', ${q})
                   ) AS rank
            FROM "Product"
            WHERE "ownerId" = ${ownerId}
              AND to_tsvector('english', coalesce(name,'') || ' ' || coalesce(sku,'') || ' ' || coalesce(category,'') || ' ' || coalesce(description,''))
                  @@ plainto_tsquery('english', ${q})
            ORDER BY rank DESC
            LIMIT ${take}
          `;
          for (const row of products) {
            items.push({
              id: row.id,
              type: "product",
              title: row.name,
              subtitle: `${row.sku} · ${row.category}`,
              score: Number(row.rank),
              mode: "fts",
            });
          }

          const customers = await prisma.$queryRaw<
            Array<{ id: string; name: string; email: string | null; company: string | null; rank: number }>
          >`
            SELECT id, name, email, company,
                   ts_rank(
                     to_tsvector('english', coalesce(name,'') || ' ' || coalesce(email,'') || ' ' || coalesce(company,'') || ' ' || coalesce(phone,'')),
                     plainto_tsquery('english', ${q})
                   ) AS rank
            FROM "Customer"
            WHERE "ownerId" = ${ownerId}
              AND to_tsvector('english', coalesce(name,'') || ' ' || coalesce(email,'') || ' ' || coalesce(company,'') || ' ' || coalesce(phone,''))
                  @@ plainto_tsquery('english', ${q})
            ORDER BY rank DESC
            LIMIT ${take}
          `;
          for (const row of customers) {
            items.push({
              id: row.id,
              type: "customer",
              title: row.name,
              subtitle: [row.email, row.company].filter(Boolean).join(" · ") || "Customer",
              score: Number(row.rank),
              mode: "fts",
            });
          }
        } catch {
          // fall through to ilike
        }
      }

      if (items.length === 0) {
        const [products, customers, orders] = await Promise.all([
          prisma.product.findMany({
            where: {
              ownerId,
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { sku: { contains: q, mode: "insensitive" } },
                { category: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            },
            take,
            orderBy: { updatedAt: "desc" },
            select: { id: true, name: true, sku: true, category: true },
          }),
          prisma.customer.findMany({
            where: {
              ownerId,
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { company: { contains: q, mode: "insensitive" } },
              ],
            },
            take,
            orderBy: { updatedAt: "desc" },
            select: { id: true, name: true, email: true, company: true },
          }),
          prisma.order.findMany({
            where: {
              ownerId,
              OR: [
                { orderNumber: { contains: q, mode: "insensitive" } },
                { customer: { name: { contains: q, mode: "insensitive" } } },
              ],
            },
            take,
            orderBy: { orderedAt: "desc" },
            select: {
              id: true,
              orderNumber: true,
              status: true,
              customer: { select: { name: true } },
            },
          }),
        ]);

        for (const row of products) {
          items.push({
            id: row.id,
            type: "product",
            title: row.name,
            subtitle: `${row.sku} · ${row.category}`,
            score: 0.5,
            mode: "ilike",
          });
        }
        for (const row of customers) {
          items.push({
            id: row.id,
            type: "customer",
            title: row.name,
            subtitle: [row.email, row.company].filter(Boolean).join(" · ") || "Customer",
            score: 0.5,
            mode: "ilike",
          });
        }
        for (const row of orders) {
          items.push({
            id: row.id,
            type: "order",
            title: row.orderNumber,
            subtitle: `${row.customer.name} · ${row.status}`,
            score: 0.45,
            mode: "ilike",
          });
        }
      }

      // Semantic product boost using local embeddings when available.
      try {
        const queryVec = embedText(q);
        const embeddings = await prisma.productEmbedding.findMany({
          where: { ownerId, model: "local-hash-v1" },
          take: 200,
          select: {
            productId: true,
            embedding: true,
            product: { select: { name: true, sku: true, category: true } },
          },
        });
        for (const row of embeddings) {
          if (!Array.isArray(row.embedding)) continue;
          const score = cosineSimilarity(queryVec, row.embedding as number[]);
          if (score < 0.35) continue;
          if (items.some((item) => item.id === row.productId && item.type === "product")) continue;
          items.push({
            id: row.productId,
            type: "product",
            title: row.product.name,
            subtitle: `${row.product.sku} · ${row.product.category}`,
            score,
            mode: "semantic",
          });
        }
      } catch {
        // embeddings optional
      }

      items.sort((a, b) => b.score - a.score);
      return {
        query: q,
        engine: canFts ? "postgresql-fts+semantic" : "ilike+semantic",
        items: items.slice(0, take),
      };
    },
    ["search", ownerId],
  );
}

export async function searchCapabilities() {
  const [fts, trgm] = await Promise.all([
    ftsAvailable(),
    prisma
      .$queryRaw<{ exists: boolean }[]>`
        SELECT EXISTS (
          SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'
        ) AS exists
      `
      .then((rows) => Boolean(rows[0]?.exists))
      .catch(() => false),
  ]);
  return {
    fullTextSearch: fts,
    trigram: trgm,
    semantic: true,
    note: "Queries use parameterized Prisma/raw SQL only.",
  };
}

/** Keep unused Prisma import for typed raw helpers in tooling. */
void Prisma;
