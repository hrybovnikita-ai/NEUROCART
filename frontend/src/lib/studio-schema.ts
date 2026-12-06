import { z } from "zod";

export const studioModule = z.enum(["data", "models", "pricing", "inventory", "control"]);
const id = z.string().min(1).max(100);
export const dataImportSchema = z.object({ name: z.string().trim().min(1).max(100), format: z.enum(["csv", "json", "xlsx"]), content: z.string().min(1).max(800000).regex(/^[A-Za-z0-9+/]*={0,2}$/), deduplicate: z.boolean().default(true) }).strict();
export const preparedDataSchema = z.object({
  columns: z.array(z.string()).max(50), rows: z.array(z.array(z.union([z.string(), z.number().finite(), z.boolean(), z.null()]))).max(5000),
  profiles: z.array(z.object({ name: z.string(), numeric: z.boolean(), missing: z.number(), mean: z.number().nullable(), min: z.number().nullable(), max: z.number().nullable() })),
  cleaning: z.object({ originalRows: z.number(), emptyRowsRemoved: z.number(), duplicatesRemoved: z.number(), trimmed: z.boolean() }),
});
export const modelActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("train"), datasetId: id, features: z.array(z.string()).length(4).refine(a => new Set(a).size === 4, "Choose four distinct features."), target: z.string(), framework: z.enum(["pytorch", "keras", "sklearn"]), epochs: z.number().int().min(1).max(200) }).strict(),
  z.object({ action: z.literal("evaluate"), version: z.string().regex(/^[a-f0-9]{32}$/) }).strict(),
]);
export const pricingActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("forecast"), productId: id, unitCost: z.number().finite().min(0).max(1e9), horizonDays: z.number().int().min(1).max(90).default(30) }).strict(),
  z.object({ action: z.literal("apply"), forecastId: id }).strict(),
]);
export const priceResultSchema = z.object({ status: z.enum(["ready", "insufficient_history"]), reason: z.string(), recommendedPrice: z.number().positive().optional(), expectedProfit: z.number().optional(), elasticity: z.number().optional(), observations: z.number().optional(), horizonDays: z.number().optional(), curve: z.array(z.object({ price: z.number(), demand: z.number(), revenue: z.number(), profit: z.number() })) });
export const inventoryInputSchema = z.object({ leadDays: z.number().int().min(1).max(90).default(7), notify: z.boolean().default(false) }).strict();
export const stockResultSchema = z.object({ products: z.array(z.object({ id: z.string(), name: z.string(), stock: z.number(), dailyDemand: z.number(), daysRemaining: z.number().nullable(), reorderPoint: z.number(), suggestedOrder: z.number(), lowStock: z.boolean(), confidence: z.string() })), leadDays: z.number(), method: z.string() });
export type PreparedData = z.infer<typeof preparedDataSchema>;
export type PriceResult = z.infer<typeof priceResultSchema>;
export type StockResult = z.infer<typeof stockResultSchema>;

export function trainingColumns(data: PreparedData, features: string[], target: string) {
  if (features.includes(target)) throw new Error("The target cannot also be a feature.");
  const indices = features.map(c => data.columns.indexOf(c));
  const targetIndex = data.columns.indexOf(target);
  if (indices.some(i => i < 0) || targetIndex < 0) throw new Error("Select columns from this dataset.");
  const rows = data.rows.map(row => indices.map(i => row[i]));
  const targets = data.rows.map(row => row[targetIndex]);
  return { rows, targets };
}
