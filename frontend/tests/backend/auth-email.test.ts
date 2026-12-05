import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fsMock = vi.hoisted(() => ({
  appendFile: vi.fn(async (_path: string, data: string) => data),
  mkdir: vi.fn(async () => undefined),
}));

vi.mock("node:fs/promises", () => fsMock);

import { deliverPasswordResetEmail } from "@/lib/auth-email";

describe("deliverPasswordResetEmail", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllEnvs();
  });

  it("writes masked development reset entries without full email content", async () => {
    vi.stubEnv("PASSWORD_RESET_DELIVERY", "file");
    vi.stubEnv("NODE_ENV", "development");
    await deliverPasswordResetEmail({
      to: "owner@example.com",
      subject: "Reset",
      html: '<p><a href="http://localhost:3000/reset-password?token=abc">Reset</a></p>',
    });
    expect(fsMock.appendFile).toHaveBeenCalledTimes(1);
    const line = String(fsMock.appendFile.mock.calls[0]?.[1] ?? "");
    const entry = JSON.parse(line);
    expect(entry.to).toBe("ow***@example.com");
    expect(entry.resetUrl).toContain("token=abc");
    expect(line).not.toContain("owner@example.com");
  });

  it("rejects file delivery in production", async () => {
    vi.stubEnv("PASSWORD_RESET_DELIVERY", "file");
    vi.stubEnv("NODE_ENV", "production");
    await expect(
      deliverPasswordResetEmail({ to: "owner@example.com", subject: "Reset", html: "<p>link</p>" }),
    ).rejects.toThrow(/development-only/i);
  });
});