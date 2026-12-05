import { Prisma } from "@prisma/client";
import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { prisma } from "@/lib/prisma";
import { recordExecution } from "@/lib/services/ai-platform";
import { recordAiPrediction } from "@/lib/services/workspace";

const inventoryResponseSchema = z.object({
  status: z.string(),
  method: z.string(),
  library: z.string(),
  note: z.string(),
  confidence: z.number().optional(),
  items: z.array(z.object({
    id: z.string(),
    name: z.string(),
    sku: z.string(),
    stock: z.number().int(),
    unitsSold30d: z.number(),
    dailyVelocity: z.number(),
    daysUntilStockout: z.number().nullable(),
    recommendedReorder: z.number().int(),
    risk: z.string(),
    confidence: z.number(),
  })),
}).passthrough();

export async function getInventoryIntelligence(ownerId: string) {
  const rows = await prisma.$queryRaw<Array<{
    id: string;
    name: string;
    sku: string;
    stock: number;
    units_sold_30d: number;
  }>>(Prisma.sql`
    SELECT p.id, p.name, p.sku, p.stock,
           COALESCE(SUM(
             CASE
               WHEN o."status" NOT IN ('CANCELLED'::"OrderStatus", 'REFUNDED'::"OrderStatus")
                AND o."orderedAt" >= NOW() - INTERVAL '30 days'
               THEN oi.quantity
               ELSE 0
             END
           ), 0)::int AS units_sold_30d
    FROM "Product" p
    LEFT JOIN "OrderItem" oi
      ON oi."ownerId" = p."ownerId" AND oi."productId" = p.id
    LEFT JOIN "Order" o
      ON o."ownerId" = oi."ownerId" AND o.id = oi."orderId"
    WHERE p."ownerId" = ${ownerId}
      AND p."isActive" = true
    GROUP BY p.id
    ORDER BY p.stock ASC, p.name ASC
    LIMIT 200
  `);

  const started = Date.now();
  const engine = await callAIEngine(
    "/insights/inventory",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: rows.map((row) => ({
          id: row.id,
          name: row.name,
          sku: row.sku,
          stock: row.stock,
          units_sold_30d: row.units_sold_30d,
        })),
      }),
    },
    inventoryResponseSchema,
  );
  const latencyMs = Date.now() - started;

  await recordAiPrediction(ownerId, {
    kind: "inventory-intelligence",
    model: "local-ai-engine",
    input: { products: rows.length },
    output: {
      confidence: engine.confidence ?? null,
      items: engine.items.map((item) => ({
        id: item.id,
        risk: item.risk,
        recommendedReorder: item.recommendedReorder,
        confidence: item.confidence,
      })),
    },
    latencyMs,
    metrics: { products: rows.length, items: engine.items.length },
  });
  await recordExecution(ownerId, {
    route: "/insights/inventory",
    modelKey: "inventory-intel",
    ok: true,
    latencyMs,
    metrics: { products: rows.length, items: engine.items.length },
  });

  return engine;
}