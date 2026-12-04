import { z, type ZodType } from "zod";
import { ApiError } from "@/lib/api/http";

const engineHealthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  engine: z.string(),
  models: z.object({
    recommendations: z.enum(["ready", "unavailable"]),
    visualSearch: z.enum(["ready", "weights-download-on-first-use"]),
  }),
});

export type AIEngineHealth = z.infer<typeof engineHealthSchema>;

function engineEndpoint(path: string): URL {
  const base = new URL(process.env.AI_ENGINE_URL ?? "http://127.0.0.1:8000");
  if (!["http:", "https:"].includes(base.protocol)) {
    throw new ApiError(503, "ai_engine_unavailable", "Local AI Engine is unavailable.");
  }
  base.pathname = `${base.pathname.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
  base.search = "";
  return base;
}

export async function callAIEngine<T>(
  path: string,
  init: RequestInit,
  responseSchema: ZodType<T>,
  timeoutMs = 15_000,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(engineEndpoint(path), {
      ...init,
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
