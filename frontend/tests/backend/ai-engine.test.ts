import { describe, expect, it, vi, beforeEach } from "vitest";
import { z } from "zod";

describe("checkAIEngineHealth", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("returns null when the local engine does not respond", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new Error("connection refused");
    }));
    const { checkAIEngineHealth } = await import("@/lib/ai-engine");
    await expect(checkAIEngineHealth()).resolves.toBeNull();
  });

  it("attaches service authorization when a JWT secret is configured", async () => {
    const previous = process.env.INTERNAL_SERVICE_JWT_SECRET;
    process.env.INTERNAL_SERVICE_JWT_SECRET = "01234567890123456789012345678901";
    const fetchMock = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) =>
        new Response(JSON.stringify({ status: "ok" }), init),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();
    try {
      const { callAIEngine } = await import("@/lib/ai-engine");
      await callAIEngine(
        "/train/recommendations",
        { method: "POST", headers: { "content-type": "application/json" }, body: "{}" },
        z.object({ status: z.string() }),
        5_000,
      );
      expect(fetchMock).toHaveBeenCalled();
      const init = fetchMock.mock.calls[0]?.[1];
      expect(init).toBeDefined();
      const headers = new Headers(init?.headers);
      expect(headers.get("authorization")?.startsWith("Bearer ")).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.INTERNAL_SERVICE_JWT_SECRET;
      else process.env.INTERNAL_SERVICE_JWT_SECRET = previous;
    }
  });

  it("parses a healthy engine payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({
        status: "ok",
        engine: "NEUROCART Local AI Engine",
        models: {
          recommendations: "ready",
          visualSearch: "ready",
          insights: "ready",
          inventory: "ready",
          monitoring: "ready",
        },
        monitoring: {
          requestsTotal: 2,
          errorsTotal: 0,
          errorRate: 0,
          avgLatencyMs: 10,
          routes: {},
        },
      }))),
    );
    const { checkAIEngineHealth } = await import("@/lib/ai-engine");
    const health = await checkAIEngineHealth();
    expect(health?.status).toBe("ok");
    expect(health?.models.recommendations).toBe("ready");
  });
});