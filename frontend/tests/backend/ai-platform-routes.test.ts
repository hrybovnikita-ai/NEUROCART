import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  api: { getSession: vi.fn() },
}));
const platformMock = vi.hoisted(() => ({
  listAiModels: vi.fn(),
  listTrainingDatasets: vi.fn(),
  listExecutions: vi.fn(),
  queueRecommendationTraining: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/services/ai-platform", () => platformMock);

import { GET as getModels } from "../../src/app/api/ai/models/route";
import { GET as getDatasets } from "../../src/app/api/ai/training-datasets/route";
import { GET as getExecutions } from "../../src/app/api/ai/executions/route";
import { POST as postJobs } from "../../src/app/api/system/jobs/route";

describe("AI platform routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({ user: { id: "owner-a" } });
    platformMock.listAiModels.mockResolvedValue([
      {
        id: "1",
        key: "recommendations",
        name: "Recommendation Network",
        framework: "PyTorch",
        version: "1.0.0",
        status: "ready",
        metrics: null,
        artifactPath: null,
        trainedAt: null,
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);
    platformMock.listTrainingDatasets.mockResolvedValue([]);
    platformMock.listExecutions.mockResolvedValue([]);
    platformMock.queueRecommendationTraining.mockResolvedValue({
      id: "job-1",
      kind: "ai.train.recommendations",
      status: "QUEUED",
    });
  });

  it("lists registered AI models", async () => {
    const response = await getModels(new Request("http://localhost/api/ai/models"));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.items[0]?.key).toBe("recommendations");
  });

  it("lists training datasets and executions", async () => {
    expect((await getDatasets(new Request("http://localhost/api/ai/training-datasets"))).status).toBe(200);
    expect((await getExecutions(new Request("http://localhost/api/ai/executions?limit=10"))).status).toBe(200);
  });

  it("queues recommendation training jobs", async () => {
    const response = await postJobs(new Request("http://localhost/api/system/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "ai.train.recommendations" }),
    }));
    expect(response.status).toBe(202);
    expect(platformMock.queueRecommendationTraining).toHaveBeenCalledWith("owner-a");
  });
});
