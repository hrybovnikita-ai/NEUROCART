import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { callAIEngine } from "@/lib/ai-engine";
import { enqueueJob } from "@/lib/jobs";
import { z } from "zod";

const trainResponseSchema = z.object({
  status: z.string(),
  model: z.string(),
  metrics: z.object({
    trainLoss: z.number(),
    validationLoss: z.number(),
    mae: z.number(),
    rmse: z.number(),
    r2: z.number(),
    epochs: z.number(),
    samples: z.number(),
    version: z.number().optional(),
  }),
  artifactPath: z.string().optional(),
  checkpointPath: z.string().optional(),
  version: z.number().optional(),
  dataSource: z.string().optional(),
});

function stableFeature(value: string): number {
  const digest = createHash("sha256").update(value).digest();
  return digest.readUInt32BE(0) / 0xffffffff;
}

async function buildRecommendationFeatureRows(ownerId: string): Promise<number[][]> {
  const products = await prisma.$queryRaw<Array<{
    id: string;
    name: string;
    category: string;
    price: string;
    units_sold: number;
  }>>(Prisma.sql`
    SELECT p.id, p.name, p.category, p.price::text AS price,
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
    GROUP BY p.id
    ORDER BY units_sold DESC, p."createdAt" DESC
    LIMIT 500
  `);

  if (products.length === 0) return [];

  const categories = [...new Set(products.map(({ category }) => category))].sort();
  const categoryFeatures = new Map(
    categories.map((category, index) => [
      category,
      categories.length > 1 ? index / (categories.length - 1) : 0,
    ]),
  );
  const maximumPrice = Math.max(...products.map(({ price }) => Number(price)), 1);
  const maximumPopularity = Math.max(...products.map(({ units_sold }) => Math.log1p(units_sold)), 1);

  return products.map((product) => [
    categoryFeatures.get(product.category) ?? 0,
    stableFeature(product.name),
    Number(product.price) / maximumPrice,
    Math.log1p(product.units_sold) / maximumPopularity,
  ]);
}

export async function ensureDefaultAiModels(ownerId: string) {
  const defaults = [
    { key: "recommendations", name: "Recommendation Network", framework: "PyTorch" },
    { key: "visual-search", name: "Visual Search ResNet18", framework: "Torchvision" },
    { key: "demand-forecast", name: "Demand Forecast", framework: "NumPy/Scikit-learn" },
    { key: "customer-segments", name: "Customer Segmentation", framework: "Scikit-learn" },
    { key: "anomaly-detection", name: "Sales Anomaly Detection", framework: "Scikit-learn" },
    { key: "inventory-intel", name: "Inventory Intelligence", framework: "Pandas" },
  ];
  await prisma.$transaction(
    defaults.map((item) =>
      prisma.aiModelMetadata.upsert({
        where: { ownerId_key: { ownerId, key: item.key } },
        create: {
          ownerId,
          key: item.key,
          name: item.name,
          framework: item.framework,
          status: "ready",
          updatedAt: new Date(),
        },
        update: {},
      }),
    ),
  );
}

export async function listAiModels(ownerId: string) {
  await ensureDefaultAiModels(ownerId);
  return prisma.aiModelMetadata.findMany({
    where: { ownerId },
    orderBy: [{ key: "asc" }],
  });
}

export async function listTrainingDatasets(ownerId: string) {
  return prisma.aiTrainingDataset.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function listExecutions(ownerId: string, limit = 30) {
  return prisma.aiExecutionHistory.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
  });
}

export async function recordExecution(
  ownerId: string,
  input: {
    route: string;
    modelKey?: string;
    ok: boolean;
    latencyMs: number;
    detail?: string;
    metrics?: Prisma.InputJsonValue;
  },
) {
  return prisma.aiExecutionHistory.create({
    data: {
      ownerId,
      route: input.route,
      modelKey: input.modelKey,
      ok: input.ok,
      latencyMs: input.latencyMs,
      detail: input.detail,
      metrics: input.metrics ?? Prisma.JsonNull,
    },
  });
}

export async function queueRecommendationTraining(ownerId: string) {
  return enqueueJob(ownerId, "ai.train.recommendations", { source: "local-engine" });
}

export async function runRecommendationTraining(ownerId: string) {
  const started = Date.now();
  const featureRows = await buildRecommendationFeatureRows(ownerId);
  const result = await callAIEngine(
    "/train/recommendations",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        epochs: 40,
        samples: 600,
        features: featureRows.length >= 8 ? featureRows : undefined,
      }),
    },
    trainResponseSchema,
    120_000,
  );

  const dataSource = result.dataSource ?? (featureRows.length >= 8 ? "catalog" : "synthetic");
  const dataset = await prisma.aiTrainingDataset.create({
    data: {
      ownerId,
      name:
        dataSource === "catalog"
          ? "Recommendation catalog features"
          : "Recommendation synthetic features",
      purpose: "recommendations",
      source: dataSource,
      rowCount: result.metrics.samples,
      featureSchema: {
        fields: ["category", "brand", "budget", "popularity"],
        target: "affinity",
      },
      sample: {
        note:
          dataSource === "catalog"
            ? "Derived from active products and order history in PostgreSQL."
            : "Generated locally inside the Python AI Engine.",
        preview: featureRows.slice(0, 3),
      },
      updatedAt: new Date(),
    },
  });

  await prisma.aiModelMetadata.upsert({
    where: { ownerId_key: { ownerId, key: "recommendations" } },
    create: {
      ownerId,
      key: "recommendations",
      name: "Recommendation Network",
      framework: "PyTorch",
      status: "ready",
      metrics: result.metrics,
      artifactPath: result.checkpointPath ?? result.artifactPath ?? "weights/recommendations.pth",
      version: String(result.version ?? result.metrics.version ?? 1),
      trainedAt: new Date(),
      updatedAt: new Date(),
    },
    update: {
      status: "ready",
      metrics: result.metrics,
      artifactPath: result.checkpointPath ?? result.artifactPath ?? "weights/recommendations.pth",
      version:
        result.version != null || result.metrics.version != null
          ? String(result.version ?? result.metrics.version)
          : undefined,
      trainedAt: new Date(),
      updatedAt: new Date(),
    },
  });

  await recordExecution(ownerId, {
    route: "/train/recommendations",
    modelKey: "recommendations",
    ok: true,
    latencyMs: Date.now() - started,
    metrics: result.metrics,
  });

  return { result, dataset };
}
