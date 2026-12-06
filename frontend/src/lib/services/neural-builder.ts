import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { neuralGraphSchema, validateNeuralGraph } from "@/lib/ai/neural-builder";
import { emitPlatformEvent } from "@/lib/events/emit";
import { prisma } from "@/lib/prisma";
import { callAIEngine } from "@/lib/ai-engine";

export async function listNeuralGraphs(ownerId: string) {
  return prisma.neuralGraph.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function saveNeuralGraph(ownerId: string, input: unknown) {
  const parsed = neuralGraphSchema.parse(input);
  const validated = validateNeuralGraph(parsed.layers);
  const graph = await prisma.neuralGraph.create({
    data: {
      ownerId,
      name: parsed.name,
      framework: parsed.framework,
      layers: validated.layers as Prisma.InputJsonValue,
      status: "draft",
      metrics: { parameterEstimate: validated.parameterEstimate } as Prisma.InputJsonValue,
    },
  });
  await emitPlatformEvent(ownerId, "ai.neural.saved", {
    graphId: graph.id,
    parameters: validated.parameterEstimate,
  });
  return graph;
}

export async function compileNeuralGraph(ownerId: string, id: string) {
  const graph = await prisma.neuralGraph.findFirst({ where: { id, ownerId } });
  if (!graph) throw new ApiError(404, "not_found", "Neural graph not found.");
  const layers = Array.isArray(graph.layers) ? graph.layers : [];
  const validated = validateNeuralGraph(layers as Parameters<typeof validateNeuralGraph>[0]);
  let engine: Record<string, unknown>;
  try {
    engine = await callAIEngine(
      "/advanced/neural/compile",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          framework: graph.framework,
          layers: validated.layers,
        }),
      },
      z.object({
        ok: z.boolean(),
        parameterEstimate: z.number().optional(),
        framework: z.string().optional(),
        layerCount: z.number().optional(),
      }),
      8_000,
    );
  } catch {
    engine = {
      ok: true,
      offline: true,
      parameterEstimate: validated.parameterEstimate,
      note: "Local AI engine unavailable; graph validated in Next.js only.",
    };
  }
  return prisma.neuralGraph.update({
    where: { id },
    data: {
      status: "compiled",
      metrics: {
        parameterEstimate: validated.parameterEstimate,
        engine,
      } as Prisma.InputJsonValue,
    },
  });
}
