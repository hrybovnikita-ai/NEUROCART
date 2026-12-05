import { Prisma } from "@prisma/client";
import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { withAuthenticatedUser, success } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { recordExecution } from "@/lib/services/ai-platform";
import { recordAiPrediction } from "@/lib/services/workspace";

const insightSchema = z.object({
  status: z.string(),
  method: z.string(),
  library: z.string(),
  note: z.string(),
}).passthrough();

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() - 29);
    const rows = await prisma.$queryRaw<Array<{ day: Date; orders: number; sales: Prisma.Decimal }>>(Prisma.sql`
      SELECT date_trunc('day', "orderedAt") AS day,
             COUNT(*)::int AS orders,
             COALESCE(SUM(total), 0)::numeric AS sales
      FROM "Order"
      WHERE "ownerId" = ${ownerId}
        AND "orderedAt" >= ${start}
        AND "status" NOT IN ('CANCELLED'::"OrderStatus", 'REFUNDED'::"OrderStatus")
      GROUP BY 1
      ORDER BY 1
    `);
    const customers = await prisma.customer.findMany({
      where: { ownerId },
      select: {
        id: true,
        orders: {
          where: { status: { notIn: ["CANCELLED", "REFUNDED"] } },
          select: { total: true },
        },
      },
      take: 200,
    });
    const orderCounts = rows.map((row) => row.orders);
    const sales = rows.map((row) => Number(row.sales));
    const points = customers.map((customer) => [
      customer.orders.length,
      customer.orders.reduce((sum, order) => sum + Number(order.total), 0),
    ]);
    const started = Date.now();
    const [forecast, segments, anomalies] = await Promise.all([
      callAIEngine("/insights/forecast", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ values: orderCounts, horizon: 7 }),
      }, insightSchema),
      callAIEngine("/insights/segments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ points, clusters: Math.min(3, Math.max(2, Math.floor(points.length / 3) || 2)) }),
      }, insightSchema),
      callAIEngine("/insights/anomalies", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ values: sales }),
      }, insightSchema),
    ]);
    const latencyMs = Date.now() - started;
    const payload = {
      label: "Computed from your orders with confidence scores only where the local models report justified statistics.",
      history: rows.map((row) => ({
        date: row.day.toISOString(),
        orders: row.orders,
        sales: row.sales.toFixed(2),
      })),
      forecast,
      segments,
      anomalies,
    };
    const metrics = {
      days: 30,
      customers: points.length,
      historyPoints: rows.length,
      latencyMs,
    };
    await recordAiPrediction(ownerId, {
      kind: "commerce-insights",
      model: "local-ai-engine",
      input: { days: 30, customers: points.length },
      output: JSON.parse(JSON.stringify({ forecast, segments, anomalies })) as Prisma.InputJsonValue,
      latencyMs,
      metrics,
    });
    await recordExecution(ownerId, {
      route: "/insights/commerce",
      modelKey: "demand-forecast",
      ok: true,
      latencyMs,
      metrics,
    });
    return success(payload);
  });
}
