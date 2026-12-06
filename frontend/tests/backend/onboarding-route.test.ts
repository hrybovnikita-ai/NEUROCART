import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  api: { getSession: vi.fn() },
}));
const onboardingMock = vi.hoisted(() => ({
  getOnboarding: vi.fn(),
  updateOnboarding: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/services/onboarding", () => onboardingMock);

import { GET, PATCH } from "../../src/app/api/onboarding/route";

describe("onboarding API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({
      user: { id: "owner-onboard" },
      session: { id: "sess-1" },
    });
    onboardingMock.getOnboarding.mockResolvedValue({
      completed: false,
      step: "welcome",
      checklist: ["welcome"],
      dismissedAt: null,
    });
    onboardingMock.updateOnboarding.mockResolvedValue({
      completed: true,
      step: "settings",
      checklist: ["welcome"],
      dismissedAt: "2026-12-06T00:00:00.000Z",
    });
  });

  it("returns onboarding state for authenticated users", async () => {
    const response = await GET(new Request("http://localhost/api/onboarding"));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-neurocart-gateway")).toBe("v1");
    const body = await response.json();
    expect(body.step).toBe("welcome");
    expect(onboardingMock.getOnboarding).toHaveBeenCalledWith("owner-onboard");
  });

  it("updates onboarding progress", async () => {
    const response = await PATCH(
      new Request("http://localhost/api/onboarding", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ step: "settings", dismiss: true }),
      }),
    );
    expect(response.status).toBe(200);
    expect(onboardingMock.updateOnboarding).toHaveBeenCalled();
  });
});
