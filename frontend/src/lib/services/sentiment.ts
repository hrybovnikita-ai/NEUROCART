import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { ensureDefaultAiModels, recordExecution } from "@/lib/services/ai-platform";
import { evaluateFlag } from "@/lib/services/feature-flags";

const sentimentSchema = z.object({
  status: z.string(),
  model: z.string(),
  items: z.array(
    z.object({
      id: z.union([z.string(), z.number()]),
      text: z.string(),
      label: z.string(),
      score: z.number(),
      confidence: z.number(),
      positives: z.number().optional(),
      negatives: z.number().optional(),
    }),
  ),
  summary: z.object({
    positive: z.number().int(),
    neutral: z.number().int(),
    negative: z.number().int(),
  }),
});

export async function runSentimentAnalysis(ownerId: string, texts?: Array<{ id?: string; text: string }>) {
  const flag = await evaluateFlag(ownerId, "sentiment_analysis");
  if (!flag.enabled) {
    return {
      status: "disabled",
      model: "none",
      items: [],
      summary: { positive: 0, neutral: 0, negative: 0 },
      reason: "feature_flag_off",
    };
  }

  await ensureDefaultAiModels(ownerId);
  await prisma.aiModelMetadata.upsert({
    where: { ownerId_key: { ownerId, key: "sentiment-analysis" } },
    create: {
      ownerId,
      key: "sentiment-analysis",
      name: "AI Sentiment Analysis",
      framework: "lexicon-local",
      status: "ready",
      updatedAt: new Date(),
    },
    update: { status: "ready", updatedAt: new Date() },
  });

  let items = texts ?? [];
  if (items.length === 0) {
    const customers = await prisma.customer.findMany({
      where: { ownerId },
      take: 80,
      select: { id: true, name: true, company: true, email: true },
    });
    items = customers.map((customer) => ({
      id: customer.id,
      text: [customer.name, customer.company, customer.email].filter(Boolean).join(" · ") || "neutral customer",
    }));
  }

  const started = Date.now();
  const result = await callAIEngine(
    "/insights/sentiment",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ items }),
    },
    sentimentSchema,
    20_000,
    ownerId,
  );

  await recordExecution(ownerId, {
    route: "/insights/sentiment",
    modelKey: "sentiment-analysis",
    ok: true,
    latencyMs: Date.now() - started,
    metrics: result.summary,
  });
  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "ai.sentiment",
    resource: "AiModelMetadata",
    resourceId: "sentiment-analysis",
    metadata: result.summary,
  });

  return result;
}
