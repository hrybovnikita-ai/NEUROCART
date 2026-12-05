import { describe, expect, it } from "vitest";
import { getAccountLinkingOptions, getAuthErrorURL } from "@/lib/auth-account-linking";
import { authFormError, authOAuthError } from "@/lib/auth-errors";

describe("secure Google account linking policy", () => {
  it("keeps Google trusted only when OAuth credentials exist", () => {
    expect(getAccountLinkingOptions({}).trustedProviders).toEqual([]);
    expect(
      getAccountLinkingOptions({
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
        BETTER_AUTH_URL: "http://localhost:3000",
      }).trustedProviders,
    ).toEqual(["google"]);
  });

  it("requires verified local emails and matching addresses for implicit linking", () => {
    const options = getAccountLinkingOptions({
      GOOGLE_CLIENT_ID: "id",
      GOOGLE_CLIENT_SECRET: "secret",
    });
    expect(options.enabled).toBe(true);
    expect(options.allowDifferentEmails).toBe(false);
    expect(options.requireLocalEmailVerified).toBe(true);
    expect(options.updateUserInfoOnLink).toBe(false);
  });

  it("routes OAuth failures to the NEUROCART auth error page", () => {
    expect(getAuthErrorURL({ BETTER_AUTH_URL: "http://localhost:3000/" })).toBe(
      "http://localhost:3000/auth/error",
    );
  });
});

describe("OAuth error copy", () => {
  it("explains account_not_linked without suggesting insecure auto-link", () => {
    const details = authOAuthError("account_not_linked");
    expect(details.title).toMatch(/not linked/i);
    expect(details.message).toMatch(/password/i);
    expect(details.message).toMatch(/Settings/i);
    expect(authFormError("signin", { code: "ACCOUNT_NOT_LINKED" })).toMatch(/verified/i);
  });
});
