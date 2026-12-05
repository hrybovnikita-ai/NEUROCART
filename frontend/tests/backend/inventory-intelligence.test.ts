import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
}));
const engineMock = vi.hoisted(() => ({
  callAIEngine: vi.fn(),
}));
const workspaceMock = vi.hoisted(() => ({
  recordAiPrediction: vi.fn(),
}));
const platformMock = vi.hoisted(() => ({
  recordExecution: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/ai-engine", () => engineMock);
vi.mock("@/lib/services/workspace", () => workspaceMock);
vi.mock("@/lib/services/ai-platform", () => platformMock);

import { getInventoryIntelligence } from "@/lib/services/inventory-intelligence";

describe("getInventoryIntelligence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$queryRaw.mockResolvedValue([
      { id: "p-1", name: "SKU", sku: "SKU-1", stock: 2, units_sold_30d: 30 },
    ]);
    engineMock.callAIEngine.mockResolvedValue({
      status: "ok",
      method: "velocity_regression",
      library: "pandas",
      note: "test",
      confidence: 72,
      items: [{
        id: "p-1",
        name: "SKU",
        sku: "SKU-1",
        stock: 2,
        unitsSold30d: 30,
        dailyVelocity: 1,
        daysUntilStockout: 2,
        recommendedReorder: 10,
        risk: "critical",
        confidence: 72,
      }],
    });
  });

  it("calls the local engine and stores a prediction record", async () => {
    const result = await getInventoryIntelligence("owner-a");
    expect(result.items[0]?.risk).toBe("critical");
    expect(engineMock.callAIEngine).toHaveBeenCalledWith(
      "/insights/inventory",
      expect.objectContaining({ method: "POST" }),
      expect.anything(),
    );
    expect(workspaceMock.recordAiPrediction).toHaveBeenCalledWith(
      "owner-a",
      expect.objectContaining({ kind: "inventory-intelligence" }),
    );
    expect(platformMock.recordExecution).toHaveBeenCalledWith(
      "owner-a",
      expect.objectContaining({ route: "/insights/inventory", modelKey: "inventory-intel", ok: true }),
    );
  });
});