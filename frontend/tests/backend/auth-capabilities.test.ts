import { describe, expect, it } from "vitest";
import { getPasswordResetMode, isGoogleOAuthEnabled, isPasswordResetEnabled } from "@/lib/auth-capabilities";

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

  it("allows file-based reset only outside production", () => {
    expect(getPasswordResetMode({ PASSWORD_RESET_DELIVERY: "file", NODE_ENV: "development" })).toBe("file");
    expect(getPasswordResetMode({ PASSWORD_RESET_DELIVERY: "file", NODE_ENV: "test" })).toBe("file");
    expect(getPasswordResetMode({ PASSWORD_RESET_DELIVERY: "file", NODE_ENV: "production" })).toBe("off");
    expect(getPasswordResetMode({ PASSWORD_RESET_DELIVERY: "file", VERCEL_ENV: "production" })).toBe("off");
    expect(isPasswordResetEnabled({ PASSWORD_RESET_DELIVERY: "file", NODE_ENV: "production" })).toBe(false);
  });
});