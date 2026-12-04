import { describe, expect, it } from "vitest";
import { getPasswordStrength } from "@/lib/password-strength";

describe("getPasswordStrength", () => {
  it("returns zero score for empty input", () => {
    expect(getPasswordStrength("").score).toBe(0);
  });

  it("rates short passwords as weak", () => {
    expect(getPasswordStrength("abc").label).toBe("Weak");
  });

  it("rewards mixed character classes", () => {
    expect(getPasswordStrength("NeuroCart!2026").score).toBeGreaterThanOrEqual(3);
  });
});