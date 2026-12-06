import { z } from "zod";
import { ApiError, readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { compileNeuralGraph, listNeuralGraphs, saveNeuralGraph } from "@/lib/services/neural-builder";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const items = await listNeuralGraphs(ownerId);
    return success({ items });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        action: z.enum(["save", "compile"]).default("save"),
        id: z.string().optional(),
        name: z.string().optional(),
        framework: z.enum(["pytorch", "sklearn"]).optional(),
        layers: z.array(z.record(z.string(), z.unknown())).optional(),
      }),
    );
    if (body.action === "compile") {
      if (!body.id) throw new ApiError(400, "validation_error", "id required");
      return success({ graph: await compileNeuralGraph(ownerId, body.id) });
    }
    return success({ graph: await saveNeuralGraph(ownerId, body) }, 201);
  });
}
