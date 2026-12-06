import { describe, expect, it } from "vitest";
import { config } from "dotenv";
import { resolve } from "node:path";
import { getAccountLinkingOptions } from "@/lib/auth-account-linking";
import { getGoogleOAuthSetup } from "@/lib/auth-oauth";
import { authOAuthError } from "@/lib/auth-errors";
import { isGoogleOAuthEnabled } from "@/lib/auth-capabilities";

config({ path: resolve(process.cwd(), ".env.local"), quiet: true });

describe("Google OAuth linking and callbacks", () => {
  it("keeps secure linking defaults that block unverified takeover", () => {
    const options = getAccountLinkingOptions({
      GOOGLE_CLIENT_ID: "id",
      GOOGLE_CLIENT_SECRET: "secret",
    });
    expect(options.enabled).toBe(true);
    expect(options.requireLocalEmailVerified).toBe(true);
    expect(options.allowDifferentEmails).toBe(false);
    expect(options.trustedProviders).toEqual(["google"]);
  });

  it("routes account_not_linked to Settings → Security guidance", () => {
    const details = authOAuthError("account_not_linked");
    expect(details.secondaryHref).toContain("section=security");
    expect(details.message).toMatch(/Connect Google/i);
    expect(details.message).toMatch(/verified/i);
  });

  it("exposes Google setup status from local env without leaking secrets", () => {
    const setup = getGoogleOAuthSetup(process.env);
    expect(setup.redirectUri).toBe(setup.enabled ? setup.expectedLocalRedirectUri : null);
    expect(JSON.stringify(setup)).not.toMatch(/GOCSPX-|sk_live|sk_test|"clientSecret":\s*"/i);
    expect(setup).not.toHaveProperty("clientSecret");
    expect(setup).not.toHaveProperty("clientId");
    expect(isGoogleOAuthEnabled(process.env)).toBe(setup.enabled);
  });
});
