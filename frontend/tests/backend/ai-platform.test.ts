import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  $transaction: vi.fn(),
  aiModelMetadata: {
    upsert: vi.fn(),
    findMany: vi.fn(),
  },
  aiTrainingDataset: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  aiExecutionHistory: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  $queryRaw: vi.fn(),
}));
const engineMock = vi.hoisted(() => ({
  callAIEngine: vi.fn(),
}));
const jobsMock = vi.hoisted(() => ({
  enqueueJob: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/ai-engine", () => engineMock);
vi.mock("@/lib/jobs", () => jobsMock);

import {
  ensureDefaultAiModels,
  listAiModels,
  queueRecommendationTraining,
  runRecommendationTraining,
} from "@/lib/services/ai-platform";

describe("AI platform service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockResolvedValue([]);
    prismaMock.aiModelMetadata.findMany.mockResolvedValue([
      { key: "recommendations", name: "Recommendation Network" },
    ]);
    prismaMock.aiModelMetadata.upsert.mockResolvedValue({});
    prismaMock.aiTrainingDataset.create.mockResolvedValue({ id: "ds-1" });
    prismaMock.aiExecutionHistory.create.mockResolvedValue({ id: "ex-1" });
    prismaMock.$queryRaw.mockResolvedValue([
      { id: "p1", name: "Alpha", category: "A", price: "10", units_sold: 4 },
      { id: "p2", name: "Beta", category: "B", price: "20", units_sold: 8 },
      { id: "p3", name: "Gamma", category: "A", price: "15", units_sold: 2 },
      { id: "p4", name: "Delta", category: "C", price: "30", units_sold: 1 },
      { id: "p5", name: "Epsilon", category: "B", price: "12", units_sold: 6 },
      { id: "p6", name: "Zeta", category: "C", price: "18", units_sold: 3 },
      { id: "p7", name: "Eta", category: "A", price: "22", units_sold: 5 },
      { id: "p8", name: "Theta", category: "B", price: "9", units_sold: 7 },
    ]);
    engineMock.callAIEngine.mockResolvedValue({
      status: "ok",
      model: "RecommendationNetwork",
      dataSource: "catalog",
      artifactPath: "weights/recommendations.pth",
      metrics: {
        trainLoss: 0.01,
        validationLoss: 0.02,
        mae: 0.03,
        rmse: 0.04,
        r2: 0.9,
        epochs: 40,
        samples: 8,
      },
    });
    jobsMock.enqueueJob.mockResolvedValue({ id: "job-1", status: "QUEUED" });
  });

  it("ensures default model metadata and lists models", async () => {
    await ensureDefaultAiModels("owner-a");
    expect(prismaMock.$transaction).toHaveBeenCalled();
    const models = await listAiModels("owner-a");
    expect(models[0]?.key).toBe("recommendations");
  });

  it("queues recommendation training jobs", async () => {
    await queueRecommendationTraining("owner-a");
    expect(jobsMock.enqueueJob).toHaveBeenCalledWith(
      "owner-a",
      "ai.train.recommendations",
      { source: "local-engine" },
    );
  });

  it("trains with catalog features and persists dataset + execution history", async () => {
    const { result, dataset } = await runRecommendationTraining("owner-a");
    expect(result.dataSource).toBe("catalog");
    expect(dataset.id).toBe("ds-1");
    expect(engineMock.callAIEngine).toHaveBeenCalledWith(
      "/train/recommendations",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining("\"features\""),
      }),
      expect.anything(),
      120_000,
    );
    expect(prismaMock.aiTrainingDataset.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ source: "catalog", purpose: "recommendations" }),
      }),
    );
    expect(prismaMock.aiExecutionHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          route: "/train/recommendations",
          modelKey: "recommendations",
          ok: true,
        }),
      }),
    );
  });
});
