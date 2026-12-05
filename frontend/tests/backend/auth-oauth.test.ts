import { describe, expect, it } from "vitest";
import { getGoogleOAuthRedirectUri, getGoogleOAuthSetup } from "@/lib/auth-oauth";
import { resolveBetterAuthBaseURL } from "@/lib/auth-origins";

describe("Google OAuth setup", () => {
  it("stays disabled without credentials", () => {
    const setup = getGoogleOAuthSetup({});
    expect(setup.enabled).toBe(false);
    expect(setup.redirectUri).toBeNull();
  });

  it("builds the Better Auth callback redirect URI from BETTER_AUTH_URL", () => {
    const uri = getGoogleOAuthRedirectUri({
      GOOGLE_CLIENT_ID: "client-id",
      GOOGLE_CLIENT_SECRET: "secret",
      BETTER_AUTH_URL: "http://localhost:3000/",
    });
    expect(uri).toBe("http://localhost:3000/api/auth/callback/google");
    expect(resolveBetterAuthBaseURL({ BETTER_AUTH_URL: "http://localhost:3000/" })).toBe(
      "http://localhost:3000",
    );
  });

  it("reports local Google setup without exposing secrets", () => {
    const setup = getGoogleOAuthSetup({
      GOOGLE_CLIENT_ID: "client-id",
      GOOGLE_CLIENT_SECRET: "secret",
      BETTER_AUTH_URL: "http://localhost:3000",
    });
    expect(setup.enabled).toBe(true);
    expect(setup.redirectUri).toBe(setup.expectedLocalRedirectUri);
    expect(setup.clientIdConfigured).toBe(true);
    expect(setup.clientSecretConfigured).toBe(true);
    expect(setup).not.toHaveProperty("clientSecret");
  });
});