import { describe, expect, it } from "vitest";
import { staticTrustedOrigins } from "@/lib/auth-origins";

describe("staticTrustedOrigins", () => {
  it("includes localhost and 127.0.0.1 aliases for BETTER_AUTH_URL", () => {
    const origins = staticTrustedOrigins({
      BETTER_AUTH_URL: "http://localhost:3107",
    });
    expect(origins).toContain("http://localhost:3107");
    expect(origins).toContain("http://127.0.0.1:3107");
  });
});