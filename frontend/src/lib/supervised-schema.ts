import { z } from "zod";
const features = z.array(z.number().finite().nullable()).length(4);
export const supervisedTrainingSchema = z.object({
  framework: z.enum(["pytorch", "keras", "sklearn"]).default("pytorch"),
  rows: z.array(features).min(20).max(5000),
  targets: z.array(z.number().finite().min(0).max(1)).min(20).max(5000),
  epochs: z.number().int().min(1).max(200).default(20),
  seed: z.number().int().min(0).max(2147483647).default(42),
}).strict().refine(value => value.rows.length === value.targets.length, "Each row needs one observed target.");
export const supervisedInferenceSchema = z.object({ version: z.string().regex(/^[a-f0-9]{32}$/), rows: z.array(features).min(1).max(1000) }).strict();
export const supervisedResultSchema = z.object({ version: z.string(), framework: z.string(), metrics: z.record(z.string(), z.json()), targetSource: z.string() }).passthrough();
