import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SERVICE_JWT_ISSUER = "neurocart-api";
export const SERVICE_JWT_AUDIENCE = "neurocart-ai-engine";

export type ServiceJwtScope = "ai:train" | "ai:infer" | "ai:evaluate" | "internal:health";

type JwtPayload = {
  iss: string;
  aud: string;
  sub: string;
  scopes: ServiceJwtScope[];
  iat: number;
  exp: number;
  jti: string;
};

function base64UrlEncode(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecode(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

export function resolveServiceJwtSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const candidate =
    env.INTERNAL_SERVICE_JWT_SECRET?.trim() ||
    env.BETTER_AUTH_SECRET?.trim() ||
    "";
  if (candidate.length < 32) return null;
  return candidate;
}

export function isServiceJwtConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return resolveServiceJwtSecret(env) !== null;
}

export function signServiceJwt(
  scopes: ServiceJwtScope[],
  options?: { subject?: string; ttlSeconds?: number; env?: NodeJS.ProcessEnv },
): string {
  const secret = resolveServiceJwtSecret(options?.env);
  if (!secret) {
    throw new Error("Service JWT secret is not configured (need 32+ characters).");
  }
  const ttl = Math.min(Math.max(options?.ttlSeconds ?? 300, 30), 900);
  const now = Math.floor(Date.now() / 1000);
  const payload: JwtPayload = {
    iss: SERVICE_JWT_ISSUER,
    aud: SERVICE_JWT_AUDIENCE,
    sub: options?.subject ?? "neurocart-internal",
    scopes,
    iat: now,
    exp: now + ttl,
    jti: randomBytes(12).toString("hex"),
  };
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const signature = createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${signature}`;
}

export function verifyServiceJwt(
  token: string,
  requiredScopes: ServiceJwtScope[] = [],
  env: NodeJS.ProcessEnv = process.env,
): JwtPayload {
  const secret = resolveServiceJwtSecret(env);
  if (!secret) {
    throw new Error("Service JWT secret is not configured.");
  }
  const parts = token.split(".");
  if (token.length > 8192 || parts.length !== 3 || parts.some(part => !/^[A-Za-z0-9_-]+$/.test(part))) {
    throw new Error("Invalid service token format.");
  }
  const [headerB64, bodyB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString("utf8"));
  if (!header || header.alg !== "HS256" || header.typ !== "JWT") throw new Error("Invalid service token algorithm.");
  const data = `${headerB64}.${bodyB64}`;
  const expected = createHmac("sha256", secret).update(data).digest("base64url");
  const provided = Buffer.from(signatureB64, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (provided.length !== expectedBuf.length || !timingSafeEqual(provided, expectedBuf)) {
    throw new Error("Invalid service token signature.");
  }
  const payload = JSON.parse(base64UrlDecode(bodyB64).toString("utf8")) as JwtPayload;
  const now = Math.floor(Date.now() / 1000);
  if (!payload || typeof payload !== "object" || !Number.isSafeInteger(payload.exp) || !Number.isSafeInteger(payload.iat)
    || payload.iat > now + 30 || payload.exp <= payload.iat || payload.exp - payload.iat > 900
    || typeof payload.sub !== "string" || !payload.sub || typeof payload.jti !== "string" || !payload.jti
    || !Array.isArray(payload.scopes) || payload.scopes.some(scope => typeof scope !== "string")) {
    throw new Error("Invalid service token claims.");
  }
  if (payload.iss !== SERVICE_JWT_ISSUER || payload.aud !== SERVICE_JWT_AUDIENCE) {
    throw new Error("Invalid service token audience.");
  }
  if (payload.exp <= now) {
    throw new Error("Service token expired.");
  }
  for (const scope of requiredScopes) {
    if (!payload.scopes?.includes(scope)) {
      throw new Error(`Missing required scope: ${scope}`);
    }
  }
  return payload;
}

export function serviceAuthHeaders(
  scopes: ServiceJwtScope[],
  initHeaders?: HeadersInit,
  subject?: string,
): Headers {
  const headers = new Headers(initHeaders);
  const secretConfigured = isServiceJwtConfigured();
  if (!secretConfigured) return headers;
  const token = signServiceJwt(scopes, { subject });
  headers.set("authorization", `Bearer ${token}`);
  return headers;
}

export function scopesForAiPath(path: string): ServiceJwtScope[] {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized.startsWith("/train/")) return ["ai:train"];
  if (normalized.startsWith("/evaluate/")) return ["ai:evaluate", "ai:train"];
  if (normalized.startsWith("/advanced/neural") || normalized.startsWith("/advanced/recommendations")) {
    return ["ai:train", "ai:infer"];
  }
  if (normalized.startsWith("/advanced/drift") || normalized.startsWith("/advanced/resources")) {
    return ["ai:evaluate", "ai:infer"];
  }
  return ["ai:infer"];
}
