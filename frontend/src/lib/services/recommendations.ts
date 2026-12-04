import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { callAIEngine } from "@/lib/ai-engine";
import { prisma } from "@/lib/prisma";

type RecommendationRow = {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: string;
  stock: number;
  units_sold: number;
};

const scoredProductsSchema = z.array(z.object({
  id: z.string(),
  product: z.string(),
  score: z.number().finite().min(0).max(100),
}));

function stableFeature(value: string): number {
  const digest = createHash("sha256").update(value).digest();
  return digest.readUInt32BE(0) / 0xffffffff;
}

export async function getRecommendations(
  ownerId: string,
  options: { customerId?: string; limit: number }
) {
  if (options.customerId) {
    const customer = await prisma.customer.findFirst({
      where: { id: options.customerId, ownerId },
      select: { id: true },
    });
    if (!customer) throw new ApiError(404, "not_found", "Customer was not found.");
  }

  const customerExclusion = options.customerId
    ? Prisma.sql`
      AND NOT EXISTS (
        SELECT 1
        FROM "OrderItem" purchased_item
        JOIN "Order" purchased_order
          ON purchased_order.id = purchased_item."orderId"
         AND purchased_order."ownerId" = purchased_item."ownerId"
        WHERE purchased_item."ownerId" = p."ownerId"
          AND purchased_item."productId" = p.id
          AND purchased_order."customerId" = ${options.customerId}
          AND purchased_order."status" NOT IN ('CANCELLED'::"OrderStatus", 'REFUNDED'::"OrderStatus")
      )
    `
    : Prisma.empty;

  const products = await prisma.$queryRaw<RecommendationRow[]>(Prisma.sql`
    SELECT p.id, p.name, p.sku, p.category, p.price::text AS price, p.stock,
           COALESCE(SUM(
             CASE
               WHEN o."status" NOT IN ('CANCELLED'::"OrderStatus", 'REFUNDED'::"OrderStatus")
               THEN oi.quantity
               ELSE 0
             END
           ), 0)::int AS units_sold
    FROM "Product" p
    LEFT JOIN "OrderItem" oi
      ON oi."ownerId" = p."ownerId" AND oi."productId" = p.id
    LEFT JOIN "Order" o
      ON o."ownerId" = oi."ownerId" AND o.id = oi."orderId"
    WHERE p."ownerId" = ${ownerId}
      AND p."isActive" = true
      AND p.stock > 0
      ${customerExclusion}
    GROUP BY p.id
    ORDER BY units_sold DESC, p."createdAt" DESC
    LIMIT ${options.limit}
  `);

  if (products.length === 0) return [];

  const categories = [...new Set(products.map(({ category }) => category))].sort();
  const categoryFeatures = new Map(
    categories.map((category, index) => [
      category,
      categories.length > 1 ? index / (categories.length - 1) : 0,
    ]),
  );
  const maximumPrice = Math.max(...products.map(({ price }) => Number(price)));
  const maximumPopularity = Math.max(...products.map(({ units_sold }) => Math.log1p(units_sold)));
  const productsById = new Map(products.map((product) => [product.id, product]));
  const ranked = await callAIEngine(
    "/recommendations",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        products: products.map((product) => ({
          id: product.id,
          name: product.name,
          features: [
            categoryFeatures.get(product.category) ?? 0,
            stableFeature(product.name),
            maximumPrice > 0 ? Number(product.price) / maximumPrice : 0,
            maximumPopularity > 0 ? Math.log1p(product.units_sold) / maximumPopularity : 0,
          ],
        })),
      }),
    },
    scoredProductsSchema,
  );

  if (ranked.some(({ id }) => !productsById.has(id))) {
    throw new ApiError(502, "ai_engine_invalid_response", "The local AI Engine returned an unknown product.");
  }

  return ranked.map(({ id, score }) => {
    const product = productsById.get(id);
    if (!product) throw new ApiError(502, "ai_engine_invalid_response", "The local AI Engine returned an unknown product.");
    const { units_sold: unitsSold, ...details } = product;
    return {
      ...details,
      unitsSold,
      score,
      reason: unitsSold > 0 ? "Recommended using your order history" : "Recommended from your product catalog",
    };
  });
}
