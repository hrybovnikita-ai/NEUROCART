import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  api: { getSession: vi.fn() },
}));
const engineMock = vi.hoisted(() => ({
  callAIEngine: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/ai-engine", () => engineMock);

import { GET } from "../../src/app/api/ai/monitoring/route";

describe("AI monitoring route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({ user: { id: "owner-a" } });
    engineMock.callAIEngine
      .mockResolvedValueOnce({
        requestsTotal: 3,
        errorsTotal: 0,
        errorRate: 0,
        avgLatencyMs: 12.5,
        routes: {},
      })
      .mockResolvedValueOnce({
        items: [{ route: "recommendations", duration_ms: 11, ok: true, timestamp: 1 }],
      });
  });

  it("returns engine metrics and history for authenticated users", async () => {
    const response = await GET(new Request("http://localhost/api/ai/monitoring?limit=10"));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.metrics.requestsTotal).toBe(3);
    expect(body.history.items).toHaveLength(1);
  });
});