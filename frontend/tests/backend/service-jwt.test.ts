import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import {
  isServiceJwtConfigured,
  scopesForAiPath,
  signServiceJwt,
  verifyServiceJwt,
} from "@/lib/service-jwt";

const testEnv = {
  INTERNAL_SERVICE_JWT_SECRET: "01234567890123456789012345678901",
  NODE_ENV: "test",
} as NodeJS.ProcessEnv;

describe("service JWT", () => {
  it("rejects signed malformed time claims and unexpected algorithms", () => {
    const original = signServiceJwt(["ai:infer"], { env: testEnv }).split(".");
    const payload = JSON.parse(Buffer.from(original[1], "base64url").toString());
    function forge(header: object, claims: object) {
      const data = [header, claims].map(value => Buffer.from(JSON.stringify(value)).toString("base64url")).join(".");
      return `${data}.${createHmac("sha256", testEnv.INTERNAL_SERVICE_JWT_SECRET!).update(data).digest("base64url")}`;
    }
    for (const exp of [undefined, "tomorrow", 0, payload.iat + 10000]) {
      expect(() => verifyServiceJwt(forge({ alg: "HS256", typ: "JWT" }, { ...payload, exp }), [], testEnv)).toThrow();
    }
    expect(() => verifyServiceJwt(forge({ alg: "none", typ: "JWT" }, payload), [], testEnv)).toThrow(/algorithm/);
    expect(() => verifyServiceJwt(forge({ alg: "HS256", typ: "JWT" }, { ...payload, scopes: "ai:infer" }), [], testEnv)).toThrow(/claims/);
  });
  it("detects configured secrets", () => {
    expect(isServiceJwtConfigured(testEnv)).toBe(true);
    expect(isServiceJwtConfigured({ NODE_ENV: "test" })).toBe(false);
  });

  it("maps AI Engine paths to scopes", () => {
    expect(scopesForAiPath("/train/recommendations")).toEqual(["ai:train"]);
    expect(scopesForAiPath("/evaluate/recommendations")).toEqual(["ai:evaluate", "ai:train"]);
    expect(scopesForAiPath("/recommendations")).toEqual(["ai:infer"]);
  });

  it("signs and verifies scoped tokens", () => {
    const token = signServiceJwt(["ai:train"], { env: testEnv, ttlSeconds: 120 });
    const payload = verifyServiceJwt(token, ["ai:train"], testEnv);
    expect(payload.scopes).toContain("ai:train");
    expect(payload.aud).toBe("neurocart-ai-engine");
  });

  it("rejects missing scopes", () => {
    const token = signServiceJwt(["ai:infer"], { env: testEnv });
    expect(() => verifyServiceJwt(token, ["ai:train"], testEnv)).toThrow(/scope/i);
  });
});
