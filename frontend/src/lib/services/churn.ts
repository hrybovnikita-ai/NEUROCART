import { Prisma } from "@prisma/client";
import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { recordExecution, ensureDefaultAiModels } from "@/lib/services/ai-platform";
import { dispatchWebhookEvent } from "@/lib/services/webhooks";

const churnResponseSchema = z.object({
  model: z.string(),
  framework: z.string(),
  customers: z.array(
    z.object({
      id: z.string().nullable().optional(),
      name: z.string().nullable().optional(),
      churnRisk: z.number(),
      band: z.enum(["low", "medium", "high"]),
      drivers: z.record(z.string(), z.number()).optional(),
    }),
  ),
  summary: z.object({
    scored: z.number(),
    highRisk: z.number(),
    mediumRisk: z.number(),
    lowRisk: z.number(),
  }),
});

export async function runChurnPrediction(ownerId: string) {
  await ensureDefaultAiModels(ownerId);
  await prisma.aiModelMetadata.upsert({
    where: { ownerId_key: { ownerId, key: "churn-prediction" } },
    create: {
      ownerId,
      key: "churn-prediction",
      name: "Customer Churn Prediction",
      framework: "PyTorch",
      status: "ready",
      updatedAt: new Date(),
    },
    update: { status: "ready", updatedAt: new Date() },
  });

  const customers = await prisma.customer.findMany({
    where: { ownerId },
    take: 300,
    include: {
      orders: {
        orderBy: { orderedAt: "desc" },
        select: { orderedAt: true, total: true, status: true },
      },
    },
  });

  const now = Date.now();
  const payload = customers.map((customer) => {
    const validOrders = customer.orders.filter(
      (order) => order.status !== "CANCELLED" && order.status !== "REFUNDED",
    );
    const last = validOrders[0]?.orderedAt;
    const revenue = validOrders.reduce((sum, order) => sum + Number(order.total), 0);
    return {
      id: customer.id,
      name: customer.name,
      orders: validOrders.length,
      revenue,
      daysSinceLastOrder: last ? (now - last.getTime()) / 86_400_000 : 180,
      tenureDays: (now - customer.createdAt.getTime()) / 86_400_000,
    };
  });

  const started = Date.now();
  const result = await callAIEngine(
    "/insights/churn",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customers: payload }),
    },
    churnResponseSchema,
    30_000,
  );

  await prisma.aiPrediction.create({
    data: {
      ownerId,
      kind: "churn",
      model: result.model,
      input: { customers: payload.length } as Prisma.InputJsonValue,
      output: result as unknown as Prisma.InputJsonValue,
      confidence: result.summary.scored
        ? 1 - result.summary.highRisk / Math.max(result.summary.scored, 1)
        : null,
      latencyMs: Date.now() - started,
      metrics: result.summary as Prisma.InputJsonValue,
    },
  });

  await recordExecution(ownerId, {
    route: "/insights/churn",
    modelKey: "churn-prediction",
    ok: true,
    latencyMs: Date.now() - started,
    metrics: result.summary,
  });
  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "ai.churn.predict",
    resource: "AiPrediction",
    metadata: result.summary,
  });
  void dispatchWebhookEvent(ownerId, "ai.prediction", {
    kind: "churn",
    summary: result.summary,
  });

  return result;
}
