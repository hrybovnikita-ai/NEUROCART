import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  api: { getSession: vi.fn() },
}));
const engineMock = vi.hoisted(() => ({
  callAIEngine: vi.fn(),
}));
const workspaceMock = vi.hoisted(() => ({
  recordAiPrediction: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/ai-engine", () => engineMock);
vi.mock("@/lib/services/workspace", () => workspaceMock);

import { POST } from "../../src/app/api/ai/visual-search/route";

describe("authenticated Visual Search proxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({ user: { id: "owner-a" } });
  });

  it("rejects guests before forwarding image content", async () => {
    authMock.api.getSession.mockResolvedValue(null);
    const response = await POST(new Request("http://localhost/api/ai/visual-search", {
      method: "POST",
    }));

    expect(response.status).toBe(401);
    expect(engineMock.callAIEngine).not.toHaveBeenCalled();
  });

  it("validates and forwards an authenticated image upload", async () => {
    engineMock.callAIEngine.mockResolvedValue({
      engine: "NEUROCART Local AI Engine",
      model: "ResNet18",
      framework: "PyTorch",
      totalResults: 1,
      confidence: 92.4,
      results: [{ product: "similar-product", image: "similar.png", similarity: 92.4, confidence: 92.4 }],
    });
    const form = new FormData();
    form.append("image", new File(["image"], "query.png", { type: "image/png" }));
    const response = await POST(new Request(
      "http://localhost/api/ai/visual-search?topK=3",
      { method: "POST", body: form },
    ));

    expect(response.status).toBe(200);
    expect(engineMock.callAIEngine).toHaveBeenCalledWith(
      "/visual-search?top_k=3",
      expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
      expect.anything(),
      60_000,
    );
    const forwardedForm = engineMock.callAIEngine.mock.calls[0][1].body as FormData;
    expect(forwardedForm.get("image")).toBeInstanceOf(File);
  });

  it("rejects unsupported formats and oversized images", async () => {
    const unsupported = new FormData();
    unsupported.append("image", new File(["data"], "document.txt", { type: "text/plain" }));
    const unsupportedResponse = await POST(new Request(
      "http://localhost/api/ai/visual-search",
      { method: "POST", body: unsupported },
    ));
    expect(unsupportedResponse.status).toBe(415);

    const oversized = new FormData();
    oversized.append("image", new File(
      [new Uint8Array(8 * 1024 * 1024 + 1)],
      "large.png",
      { type: "image/png" },
    ));
    const oversizedResponse = await POST(new Request(
      "http://localhost/api/ai/visual-search",
      { method: "POST", body: oversized },
    ));
    expect(oversizedResponse.status).toBe(413);
    expect(engineMock.callAIEngine).not.toHaveBeenCalled();
  });
});
