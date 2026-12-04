import { describe, expect, it } from "vitest";
import { isGoogleOAuthEnabled, isPasswordResetEnabled } from "@/lib/auth-capabilities";

describe("auth capabilities", () => {
  it("detects Google OAuth when both variables exist", () => {
    expect(
      isGoogleOAuthEnabled({
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
      }),
    ).toBe(true);
    expect(isGoogleOAuthEnabled({ GOOGLE_CLIENT_ID: "id" })).toBe(false);
  });

  it("enables password reset only with email delivery configuration", () => {
    expect(
      isPasswordResetEnabled({
        RESEND_API_KEY: "key",
        RESEND_FROM: "NEUROCART <dev@example.com>",
      }),
    ).toBe(true);
    expect(isPasswordResetEnabled({})).toBe(false);
  });
});