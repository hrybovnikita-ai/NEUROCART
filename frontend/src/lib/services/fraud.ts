import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { ensureDefaultAiModels, recordExecution } from "@/lib/services/ai-platform";
import { evaluateFlag } from "@/lib/services/feature-flags";

const fraudSchema = z.object({
  status: z.string(),
  model: z.string(),
  items: z.array(
    z.object({
      id: z.union([z.string(), z.number()]),
      risk: z.number(),
      label: z.string(),
      reasons: z.array(z.string()),
    }),
  ),
  flagged: z.number().int(),
});

export async function runFraudDetection(ownerId: string) {
  const flag = await evaluateFlag(ownerId, "fraud_detection");
  if (!flag.enabled) {
    return { status: "disabled", model: "none", items: [], flagged: 0, reason: "feature_flag_off" };
  }

  await ensureDefaultAiModels(ownerId);
  await prisma.aiModelMetadata.upsert({
    where: { ownerId_key: { ownerId, key: "fraud-detection" } },
    create: {
      ownerId,
      key: "fraud-detection",
      name: "AI Fraud Detection",
      framework: "scikit-learn",
      status: "ready",
      updatedAt: new Date(),
    },
    update: { status: "ready", updatedAt: new Date() },
  });

  const orders = await prisma.order.findMany({
    where: { ownerId },
    take: 400,
    orderBy: { orderedAt: "desc" },
    include: { items: { select: { quantity: true } } },
  });

  const payload = orders.map((order) => {
    const hour = order.orderedAt.getUTCHours();
    const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
    return {
      id: order.id,
      amount: Number(order.total),
      quantity: quantity || 1,
      hour,
      ordersLastHour: orders.filter(
        (other) => Math.abs(other.orderedAt.getTime() - order.orderedAt.getTime()) <= 3_600_000,
      ).length,
    };
  });

  const started = Date.now();
  const result = await callAIEngine("/insights/fraud", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ orders: payload }),
  }, fraudSchema, 30_000, ownerId);

  await recordExecution(ownerId, {
    route: "/insights/fraud",
    modelKey: "fraud-detection",
    ok: true,
    latencyMs: Date.now() - started,
    metrics: { flagged: result.flagged, model: result.model, orders: payload.length },
  });
  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "ai.fraud",
    resource: "AiModelMetadata",
    resourceId: "fraud-detection",
    metadata: { flagged: result.flagged },
  });

  return result;
}
