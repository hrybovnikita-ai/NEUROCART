import { z } from "zod";

export const neuralLayerSchema = z.object({
  type: z.enum(["dense", "dropout", "relu", "tanh", "sigmoid"]),
  units: z.number().int().min(1).max(2048).optional(),
  rate: z.number().min(0).max(0.9).optional(),
});

export const neuralGraphSchema = z.object({
  name: z.string().trim().min(2).max(80),
  framework: z.enum(["pytorch", "sklearn"]).default("pytorch"),
  layers: z.array(neuralLayerSchema).min(2).max(24),
});

export type NeuralLayer = z.infer<typeof neuralLayerSchema>;

export function validateNeuralGraph(layers: NeuralLayer[]) {
  const dense = layers.filter((l) => l.type === "dense");
  if (dense.length < 1) throw new Error("At least one dense layer is required");
  if (!layers.some((l) => l.type === "dense" && (l.units ?? 0) > 0)) {
    throw new Error("Dense layers require units");
  }
  for (const layer of layers) {
    if (layer.type === "dropout" && (layer.rate == null || layer.rate <= 0)) {
      throw new Error("Dropout layers require rate > 0");
    }
    if (layer.type === "dense" && !layer.units) throw new Error("Dense layers require units");
  }
  const params = estimateParameterCount(layers);
  return { layers, parameterEstimate: params };
}

export function estimateParameterCount(layers: NeuralLayer[]): number {
  let prev = 0;
  let total = 0;
  for (const layer of layers) {
    if (layer.type !== "dense" || !layer.units) continue;
    if (prev > 0) total += prev * layer.units + layer.units;
    prev = layer.units;
  }
  return total;
}
