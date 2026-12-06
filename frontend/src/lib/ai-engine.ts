import { z, type ZodType } from "zod";
import { ApiError } from "@/lib/api/http";
import { scopesForAiPath, serviceAuthHeaders } from "@/lib/service-jwt";

const modelStateSchema = z.enum([
  "ready",
  "unavailable",
  "weights-download-on-first-use",
  "on-demand",
]);

const engineHealthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  engine: z.string(),
  models: z.object({
    recommendations: modelStateSchema,
    visualSearch: modelStateSchema,
    insights: modelStateSchema.optional(),
    inventory: modelStateSchema.optional(),
    monitoring: modelStateSchema.optional(),
    churn: modelStateSchema.optional(),
    trainingStudio: modelStateSchema.optional(),
    dataStudio: modelStateSchema.optional(),
    dynamicPricing: modelStateSchema.optional(),
    smartInventory: modelStateSchema.optional(),
  }),
  monitoring: z.object({
    requestsTotal: z.number(),
    errorsTotal: z.number(),
    errorRate: z.number(),
    avgLatencyMs: z.number(),
    routes: z.record(
      z.string(),
      z.object({
        count: z.number(),
        errors: z.number(),
        avgLatencyMs: z.number(),
      }),
    ),
  }).optional(),
});

export type AIEngineHealth = z.infer<typeof engineHealthSchema>;

function engineEndpoint(path: string): URL {
  const base = new URL(process.env.AI_ENGINE_URL ?? "http://127.0.0.1:8000");
  if (!["http:", "https:"].includes(base.protocol)) {
    throw new ApiError(503, "ai_engine_unavailable", "Local AI Engine is unavailable.");
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, base);
}

export async function callAIEngine<T>(
  path: string,
  init: RequestInit,
  responseSchema: ZodType<T>,
  timeoutMs = 15_000,
  subject?: string,
): Promise<T> {
  let response: Response;
  try {
    const headers = serviceAuthHeaders(scopesForAiPath(path), init.headers, subject);
    response = await fetch(engineEndpoint(path), {
      ...init,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ApiError(
      503,
      "ai_engine_unavailable",
      "The local AI Engine is not responding. Start the Python service and try again.",
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(502, "ai_engine_invalid_response", "The local AI Engine returned an invalid response.");
  }

  if (!response.ok) {
    const detail = z.object({ detail: z.string() }).safeParse(body);
    throw new ApiError(
      response.status >= 400 && response.status < 500 ? response.status : 502,
      "ai_engine_request_failed",
      detail.success ? detail.data.detail : "The local AI Engine could not complete the request.",
    );
  }

  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(502, "ai_engine_invalid_response", "The local AI Engine returned an invalid response.");
  }
  return parsed.data;
}

export async function checkAIEngineHealth(): Promise<AIEngineHealth | null> {
  try {
    return await callAIEngine("/health", { method: "GET" }, engineHealthSchema, 1_500);
  } catch {
    return null;
  }
}
