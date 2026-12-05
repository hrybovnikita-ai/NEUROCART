import { describe, expect, it } from "vitest";
import { authFormError } from "@/lib/auth-errors";
import { staticTrustedOrigins, isLoopbackOrigin } from "@/lib/auth-origins";

describe("auth form errors", () => {
  it("explains invalid credentials without leaking whether the email exists", () => {
    expect(authFormError("signin", { status: 401, code: "INVALID_EMAIL_OR_PASSWORD" })).toMatch(/do not match an account/i);
  });

  it("maps duplicate signup to a sign-in suggestion", () => {
    expect(authFormError("signup", { status: 422, code: "USER_ALREADY_EXISTS" })).toMatch(/already exists/i);
  });

  it("maps origin failures to a localhost vs 127.0.0.1 hint", () => {
    expect(authFormError("signin", { status: 403, code: "INVALID_ORIGIN" })).toMatch(/localhost/);
  });
});

describe("trusted origins", () => {
  it("always trusts localhost and 127.0.0.1 on port 3000", () => {
    const origins = staticTrustedOrigins({ BETTER_AUTH_URL: "http://localhost:3000/" });
    expect(origins).toEqual(expect.arrayContaining(["http://localhost:3000", "http://127.0.0.1:3000"]));
  });

  it("detects loopback origins", () => {
    expect(isLoopbackOrigin("http://127.0.0.1:3000")).toBe(true);
    expect(isLoopbackOrigin("https://example.com")).toBe(false);
  });
});