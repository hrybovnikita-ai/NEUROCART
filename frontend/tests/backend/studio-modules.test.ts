import { beforeEach, describe, expect, it, vi } from "vitest";
import { dataImportSchema, modelActionSchema, pricingActionSchema, inventoryInputSchema, preparedDataSchema, priceResultSchema, stockResultSchema, trainingColumns } from "../../src/lib/studio-schema";

const authMock = vi.hoisted(() => ({
  api: { getSession: vi.fn() },
}));
const studioMock = vi.hoisted(() => ({
  studioDatasets: vi.fn(),
  importStudioData: vi.fn(),
  studioModels: vi.fn(),
  modelAction: vi.fn(),
  pricingData: vi.fn(),
  pricingAction: vi.fn(),
  inventoryData: vi.fn(),
  controlData: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/services/studio", () => studioMock);

import { GET, POST } from "../../src/app/api/studio/[module]/route";

describe("studio schemas", () => {
  it("validates imports, training columns, pricing and inventory payloads", () => {
    const prepared = preparedDataSchema.parse({
      columns: ["f0", "f1", "f2", "f3", "y"],
      rows: Array.from({ length: 20 }, (_, i) => [i, i + 1, i + 2, i + 3, i % 2]),
      profiles: [
        { name: "f0", numeric: true, missing: 0, mean: 1, min: 0, max: 2 },
        { name: "f1", numeric: true, missing: 0, mean: 1, min: 0, max: 2 },
        { name: "f2", numeric: true, missing: 0, mean: 1, min: 0, max: 2 },
        { name: "f3", numeric: true, missing: 0, mean: 1, min: 0, max: 2 },
        { name: "y", numeric: true, missing: 0, mean: 0.5, min: 0, max: 1 },
      ],
      cleaning: { originalRows: 21, emptyRowsRemoved: 1, duplicatesRemoved: 0, trimmed: true },
    });
    expect(trainingColumns(prepared, ["f0", "f1", "f2", "f3"], "y").targets).toHaveLength(20);

    expect(dataImportSchema.parse({
      name: "demo",
      format: "csv",
      content: Buffer.from("a,b\n1,2\n").toString("base64"),
      deduplicate: true,
    }).format).toBe("csv");

    expect(modelActionSchema.parse({
      action: "train",
      datasetId: "ds1",
      features: ["f0", "f1", "f2", "f3"],
      target: "y",
      framework: "pytorch",
      epochs: 10,
    }).action).toBe("train");

    expect(pricingActionSchema.parse({
      action: "forecast",
      productId: "p1",
      unitCost: 4,
      horizonDays: 14,
    }).action).toBe("forecast");

    expect(inventoryInputSchema.parse({ leadDays: 7, notify: true }).notify).toBe(true);
    expect(priceResultSchema.parse({ status: "insufficient_history", reason: "need data", curve: [] }).curve).toEqual([]);
    expect(stockResultSchema.parse({
      products: [{
        id: "p1",
        name: "SKU",
        stock: 2,
        dailyDemand: 1,
        daysRemaining: 2,
        reorderPoint: 5,
        suggestedOrder: 8,
        lowStock: true,
        confidence: "observed_history",
      }],
      leadDays: 7,
      method: "test",
    }).products).toHaveLength(1);
  });
});

describe("studio API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({ user: { id: "owner-studio" } });
    studioMock.studioDatasets.mockResolvedValue([]);
    studioMock.studioModels.mockResolvedValue({ versions: [], jobs: [], datasets: [] });
    studioMock.pricingData.mockResolvedValue({ products: [], forecasts: [] });
    studioMock.inventoryData.mockResolvedValue({ products: [], leadDays: 7, method: "test" });
    studioMock.controlData.mockResolvedValue({
      sampledAt: new Date().toISOString(),
      cpuPercent: 12,
      loadAverage: { one: 0.1, five: 0.2, fifteen: 0.3 },
      processMemoryMB: 100,
      hostMemoryUsedMB: 1000,
      hostMemoryTotalMB: 8000,
      uptimeSeconds: 10,
      database: { status: "online", latencyMs: 1 },
      redis: "disabled",
      postgresql: "online",
      aiEngine: "online",
      aiModels: null,
      aiMonitoring: null,
      api: { recent: [], requests: 0, avgLatencyMs: 0, errors: 0 },
      jobs: [],
      logs: [],
    });
    studioMock.importStudioData.mockResolvedValue({ id: "ds1", name: "demo", rowCount: 2 });
    studioMock.modelAction.mockResolvedValue({ id: "job1", status: "QUEUED" });
    studioMock.pricingAction.mockResolvedValue({ status: "insufficient_history", reason: "need data", curve: [], id: "f1" });
  });

  it("loads each studio module for an authenticated user", async () => {
    for (const studioTarget of ["data", "models", "pricing", "inventory", "control"] as const) {
      const response = await GET(new Request(`http://localhost/api/studio/${studioTarget}`), {
        params: Promise.resolve({ module: studioTarget }),
      });
      expect(response.status).toBe(200);
    }
    expect(studioMock.studioDatasets).toHaveBeenCalledWith("owner-studio");
    expect(studioMock.controlData).toHaveBeenCalledWith("owner-studio");
  });

  it("posts data, model, pricing and inventory actions", async () => {
    const dataResponse = await POST(new Request("http://localhost/api/studio/data", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "demo",
        format: "csv",
        content: Buffer.from("a,b\n1,2\n").toString("base64"),
        deduplicate: true,
      }),
    }), { params: Promise.resolve({ module: "data" }) });
    expect(dataResponse.status).toBe(201);

    const modelResponse = await POST(new Request("http://localhost/api/studio/models", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "train",
        datasetId: "ds1",
        features: ["f0", "f1", "f2", "f3"],
        target: "y",
        framework: "sklearn",
        epochs: 5,
      }),
    }), { params: Promise.resolve({ module: "models" }) });
    expect(modelResponse.status).toBe(200);

    const pricingResponse = await POST(new Request("http://localhost/api/studio/pricing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "forecast", productId: "p1", unitCost: 3, horizonDays: 14 }),
    }), { params: Promise.resolve({ module: "pricing" }) });
    expect(pricingResponse.status).toBe(200);

    const inventoryResponse = await POST(new Request("http://localhost/api/studio/inventory", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ leadDays: 5, notify: false }),
    }), { params: Promise.resolve({ module: "inventory" }) });
    expect(inventoryResponse.status).toBe(200);
    expect(studioMock.inventoryData).toHaveBeenCalledWith("owner-studio", 5, false);
  });

  it("rejects unauthenticated studio access", async () => {
    authMock.api.getSession.mockResolvedValue(null);
    const response = await GET(new Request("http://localhost/api/studio/control"), {
      params: Promise.resolve({ module: "control" }),
    });
    expect(response.status).toBe(401);
  });
});
