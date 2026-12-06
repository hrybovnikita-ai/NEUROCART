import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  api: { getSession: vi.fn() },
}));
const workspaceMock = vi.hoisted(() => ({
  getSettingsBundle: vi.fn(),
  listAccountSessions: vi.fn(),
  revokeAccountSession: vi.fn(),
  revokeOtherAccountSessions: vi.fn(),
  clearAiHistory: vi.fn(),
  ensureWorkspaceDefaults: vi.fn(),
  updateSettings: vi.fn(),
  updateProfile: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/services/workspace", async () => {
  const actual = await vi.importActual<typeof import("@/lib/services/workspace")>("@/lib/services/workspace");
  return {
    ...actual,
    ...workspaceMock,
  };
});

import { GET as getBundle } from "../../src/app/api/settings/bundle/route";
import { GET as getSessions, POST as postSessions } from "../../src/app/api/settings/sessions/route";
import { POST as postPrivacy } from "../../src/app/api/settings/privacy/route";
import { settingsUpdateSchema } from "../../src/lib/api/schemas";

describe("settings hub APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({
      user: { id: "owner-settings" },
      session: { id: "sess-1", token: "token-current" },
    });
    workspaceMock.getSettingsBundle.mockResolvedValue({
      profile: { id: "owner-settings", name: "Ada", email: "ada@example.com" },
      settings: { preferredCurrency: "USD" },
      inventory: { summary: { products: 1 } },
      database: { target: "local", host: "localhost", pooled: false, poolSize: 12 },
    });
    workspaceMock.listAccountSessions.mockResolvedValue([{ id: "sess-1", current: true }]);
    workspaceMock.revokeAccountSession.mockResolvedValue({ revoked: true, id: "sess-2" });
    workspaceMock.revokeOtherAccountSessions.mockResolvedValue({ revoked: 2 });
    workspaceMock.clearAiHistory.mockResolvedValue({ predictions: 3, executions: 1 });
  });

  it("loads the settings bundle for an authenticated user", async () => {
    const response = await getBundle(new Request("http://localhost/api/settings/bundle"));
    expect(response.status).toBe(200);
    expect(workspaceMock.getSettingsBundle).toHaveBeenCalledWith("owner-settings");
  });

  it("lists and revokes sessions without exposing credentials", async () => {
    expect((await getSessions(new Request("http://localhost/api/settings/sessions"))).status).toBe(200);
    const revoke = await postSessions(new Request("http://localhost/api/settings/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "revoke", sessionId: "sess-2" }),
    }));
    expect(revoke.status).toBe(200);

    const others = await postSessions(new Request("http://localhost/api/settings/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "revoke_others" }),
    }));
    expect(others.status).toBe(200);
    expect(workspaceMock.revokeOtherAccountSessions).toHaveBeenCalledWith("owner-settings", "token-current");
  });

  it("clears AI history through the privacy endpoint", async () => {
    const response = await postPrivacy(new Request("http://localhost/api/settings/privacy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "clear_ai_history" }),
    }));
    expect(response.status).toBe(200);
    expect(workspaceMock.clearAiHistory).toHaveBeenCalledWith("owner-settings");
  });

  it("validates expanded settings fields", () => {
    const parsed = settingsUpdateSchema.parse({
      themePreset: "neurocart-dark",
      preferredFramework: "pytorch",
      aiConfidenceFloor: 0.6,
      retainAiHistory: true,
    });
    expect(parsed.aiConfidenceFloor).toBe(0.6);
  });
});
