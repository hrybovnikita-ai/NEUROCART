import { createHash } from "node:crypto";
import os from "node:os";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api/http";
import { callAIEngine, checkAIEngineHealth } from "@/lib/ai-engine";
import { accountApiMonitor } from "@/lib/api-monitor";
import { getRedis, redisStatus } from "@/lib/redis";
import { enqueueJob } from "@/lib/jobs";
import { supervisedTrainingSchema } from "@/lib/supervised-schema";
import { dataImportSchema, modelActionSchema, preparedDataSchema, pricingActionSchema, priceResultSchema, stockResultSchema, trainingColumns } from "@/lib/studio-schema";

const day = 86400000;
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const ai = <T>(ownerId: string, path: string, body: unknown, schema: z.ZodType<T>) => callAIEngine(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, schema, 30000, ownerId);

export async function studioDatasets(ownerId: string) {
  const rows = await prisma.dataset.findMany({ where: { ownerId, source: "ai-data-studio" }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, name: true, rowCount: true, createdAt: true, metadata: true } });
  return rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function importStudioData(ownerId: string, input: z.infer<typeof dataImportSchema>) {
  const { name, ...payload } = input;
  const prepared = await ai(ownerId, "/studio/data", payload, preparedDataSchema);
  return prisma.dataset.create({ data: { ownerId, name, source: "ai-data-studio", rowCount: prepared.rows.length, metadata: json(prepared) } });
}

export async function studioModels(ownerId: string) {
  const [versions, jobs, datasets] = await Promise.all([
    prisma.trainingExperiment.findMany({ where: { ownerId, modelKey: "supervised" }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.backgroundJob.findMany({ where: { ownerId, kind: "ai.train.supervised" }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, status: true, createdAt: true, result: true, error: true } }),
    studioDatasets(ownerId),
  ]);
  return {
    versions: versions.map(row => ({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() })),
    jobs: jobs.map(row => ({ ...row, createdAt: row.createdAt.toISOString() })),
    datasets,
  };
}

export async function modelAction(ownerId: string, input: z.infer<typeof modelActionSchema>) {
  if (input.action === "evaluate") {
    return callAIEngine(`/evaluate/supervised/${input.version}`, { method: "GET" }, z.record(z.string(), z.json()), 30000, ownerId);
  }
  const dataset = await prisma.dataset.findFirst({ where: { id: input.datasetId, ownerId, source: "ai-data-studio" } });
  if (!dataset) throw new ApiError(404, "not_found", "Dataset was not found.");
  let columns;
  try { columns = trainingColumns(preparedDataSchema.parse(dataset.metadata), input.features, input.target); }
  catch (error) { throw new ApiError(422, "invalid_columns", error instanceof Error ? error.message : "Invalid dataset columns."); }
  const payload = supervisedTrainingSchema.parse({ ...columns, framework: input.framework, epochs: input.epochs });
  const active = await prisma.backgroundJob.count({ where: { ownerId, kind: "ai.train.supervised", status: { in: ["QUEUED", "RUNNING"] } } });
  if (active >= 3) throw new ApiError(409, "training_busy", "Wait for your pending training jobs to finish.");
  const job = await enqueueJob(ownerId, "ai.train.supervised", payload);
  return { id: job.id, status: job.status };
}

export async function pricingData(ownerId: string) {
  const [products, forecasts] = await Promise.all([
    prisma.product.findMany({ where: { ownerId, isActive: true }, take: 1000, orderBy: { name: "asc" }, select: { id: true, name: true, price: true, stock: true } }),
    prisma.aiPrediction.findMany({ where: { ownerId, kind: "dynamic-pricing" }, take: 20, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    products: products.map(p => ({ ...p, price: Number(p.price) })),
    forecasts: forecasts.map(row => ({ ...row, createdAt: row.createdAt.toISOString() })),
  };
}

export async function pricingAction(ownerId: string, input: z.infer<typeof pricingActionSchema>) {
  if (input.action === "apply") {
    const forecast = await prisma.aiPrediction.findFirst({ where: { ownerId, id: input.forecastId, kind: "dynamic-pricing" } });
    if (!forecast) throw new ApiError(404, "not_found", "Forecast was not found.");
    const saved = z.object({ productId: z.string(), updatedAt: z.string() }).parse(forecast.input);
    const result = priceResultSchema.parse(forecast.output);
    if (result.status !== "ready" || !result.recommendedPrice || Date.now() - forecast.createdAt.getTime() > day) throw new ApiError(409, "forecast_expired", "Generate a fresh, valid forecast before applying a price.");
    const changed = await prisma.product.updateMany({ where: { ownerId, id: saved.productId, isActive: true, updatedAt: new Date(saved.updatedAt) }, data: { price: result.recommendedPrice } });
    if (!changed.count) throw new ApiError(409, "product_changed", "The product changed. Generate a new forecast.");
    return { applied: true, price: result.recommendedPrice };
  }
  const product = await prisma.product.findFirst({ where: { ownerId, id: input.productId, isActive: true } });
  if (!product) throw new ApiError(404, "not_found", "Product was not found.");
  // Only fulfilled orders represent realized demand. Never infer a price for days without sales.
  const items = await prisma.orderItem.findMany({ where: { ownerId, productId: product.id, order: { ownerId, status: "DELIVERED", orderedAt: { gte: new Date(Date.now() - 90 * day) } } }, select: { unitPrice: true, quantity: true, order: { select: { orderedAt: true } } } });
  const days = new Map<string, { revenue: number; quantity: number }>();
  for (const item of items) {
    const key = item.order.orderedAt.toISOString().slice(0, 10);
    const bucket = days.get(key) ?? { revenue: 0, quantity: 0 };
    bucket.revenue += Number(item.unitPrice) * item.quantity; bucket.quantity += item.quantity; days.set(key, bucket);
  }
  const result = await ai(ownerId, "/studio/pricing", { current_price: Number(product.price), unit_cost: input.unitCost, horizon_days: input.horizonDays, observations: [...days.values()].map(d => ({ price: d.revenue / d.quantity, quantity: d.quantity })) }, priceResultSchema);
  const forecast = await prisma.aiPrediction.create({ data: { ownerId, kind: "dynamic-pricing", model: "local-ridge-v1", input: { productId: product.id, updatedAt: product.updatedAt.toISOString(), unitCost: input.unitCost, horizonDays: input.horizonDays }, output: json(result) } });
  return { ...result, id: forecast.id, productName: product.name };
}

export async function inventoryData(ownerId: string, leadDays = 7, notify = false) {
  const now = new Date(); now.setUTCHours(0, 0, 0, 0);
  const start = new Date(now.getTime() - 30 * day);
  const [products, items, settings] = await Promise.all([
    prisma.product.findMany({ where: { ownerId, isActive: true }, take: 1000, orderBy: { name: "asc" }, select: { id: true, name: true, stock: true, createdAt: true } }),
    prisma.orderItem.findMany({ where: { ownerId, order: { ownerId, status: "DELIVERED", orderedAt: { gte: start, lt: now } } }, select: { productId: true, quantity: true, order: { select: { orderedAt: true } } } }),
    prisma.userSettings.findUnique({ where: { userId: ownerId } }),
  ]);
  const demand = new Map<string, number[]>();
  for (const item of items) {
    const daily = demand.get(item.productId) ?? Array<number>(30).fill(0);
    const index = Math.floor((item.order.orderedAt.getTime() - start.getTime()) / day);
    daily[index] += item.quantity; demand.set(item.productId, daily);
  }
  const result = await ai(ownerId, "/studio/inventory", { lead_days: leadDays, products: products.map(p => ({ id: p.id, name: p.name, stock: p.stock, threshold: settings?.lowStockThreshold ?? 5, daily: (demand.get(p.id) ?? Array<number>(30).fill(0)).slice(Math.max(0, Math.min(30, Math.ceil((p.createdAt.getTime() - start.getTime()) / day)))) })) }, stockResultSchema);
  if (notify) {
    for (const product of result.products.filter(p => p.lowStock)) {
      const id = `stock-${createHash("sha256").update(`${ownerId}:${product.id}:${now.toISOString()}`).digest("hex")}`;
      await prisma.notification.upsert({ where: { id }, update: {}, create: { id, ownerId, title: `Low stock: ${product.name}`, body: `${product.stock} units remain. Reorder point: ${product.reorderPoint}.`, kind: "warning", href: "/dashboard?page=Smart%20Inventory%20Management" } });
    }
  }
  return result;
}

let previousCpu = process.cpuUsage();
let previousTime = performance.now();
export async function controlData(ownerId: string) {
  const start = performance.now();
  const [database, aiHealth, redis, jobs, logs] = await Promise.all([
    prisma.$queryRaw`SELECT 1`.then(() => ({ status: "online" as const, latencyMs: performance.now() - start })).catch(() => ({ status: "offline" as const, latencyMs: null })),
    checkAIEngineHealth(),
    getRedis().then(async client => { if (!client) return redisStatus(); try { await client.get("nc:health"); return "online"; } catch { return "offline"; } }),
    prisma.backgroundJob.findMany({ where: { ownerId }, take: 10, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, status: true, createdAt: true, error: true } }),
    prisma.auditLog.findMany({ where: { ownerId }, take: 25, orderBy: { createdAt: "desc" }, select: { id: true, action: true, resource: true, createdAt: true, metadata: true } }),
  ]);
  const current = process.cpuUsage(), time = performance.now();
  const cpuPercent = Math.min(100, ((current.user - previousCpu.user + current.system - previousCpu.system) / 1000) / Math.max(1, time - previousTime) / os.availableParallelism() * 100);
  previousCpu = current; previousTime = time;
  const load = os.loadavg();
  return {
    sampledAt: new Date().toISOString(),
    cpuPercent,
    loadAverage: { one: load[0] ?? 0, five: load[1] ?? 0, fifteen: load[2] ?? 0 },
    processMemoryMB: process.memoryUsage().rss / 1048576,
    hostMemoryUsedMB: (os.totalmem() - os.freemem()) / 1048576,
    hostMemoryTotalMB: os.totalmem() / 1048576,
    uptimeSeconds: process.uptime(),
    database,
    redis,
    postgresql: database.status,
    aiEngine: aiHealth?.status === "ok" ? "online" : aiHealth ? "degraded" : "offline",
    aiModels: aiHealth?.models ?? null,
    aiMonitoring: aiHealth?.monitoring ?? null,
    api: accountApiMonitor(ownerId),
    jobs: jobs.map(job => ({ ...job, createdAt: job.createdAt.toISOString() })),
    logs: logs.map(entry => ({
      id: entry.id,
      level: entry.action.includes("fail") || entry.action.includes("error") ? "error" : "info",
      message: `${entry.action} · ${entry.resource}`,
      at: entry.createdAt.toISOString(),
      detail: entry.metadata,
    })),
  };
}
