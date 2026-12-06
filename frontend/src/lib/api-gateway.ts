import { createHash, randomUUID } from "node:crypto";
import { ApiError } from "@/lib/api/http";
import { getRedis } from "@/lib/redis";

const memory = new Map<string, { count: number; resetAt: number }>();

export type GatewayContext = {
  requestId: string;
  route: string;
  method: string;
  ownerId?: string;
};

export function createRequestId(request: Request) {
  return request.headers.get("x-request-id")?.trim() || randomUUID();
}

export function gatewayHeaders(ctx: GatewayContext) {
  return {
    "x-request-id": ctx.requestId,
    "x-neurocart-gateway": "v1",
  };
}

/** Route-aware rate limiting used by the app-level API gateway. */
export async function enforceGatewayRateLimit(ctx: GatewayContext, limit = 120, windowMs = 60_000) {
  const identity = ctx.ownerId ?? createHash("sha256").update(ctx.requestId).digest("hex").slice(0, 16);
  const key = `nc:gw:${ctx.method}:${ctx.route}:${identity}`;
  const redis = await getRedis();
  if (redis) {
    try {
      const count = Number(
        await redis.eval(
          "local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end; return n",
          { keys: [key], arguments: [String(windowMs)] },
        ),
      );
      if (count > limit) throw new ApiError(429, "rate_limited", "API gateway rate limit exceeded.");
      return;
    } catch (error) {
      if (error instanceof ApiError) throw error;
    }
  }

  const now = Date.now();
  const bucket = memory.get(key);
  if (!bucket || bucket.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > limit) throw new ApiError(429, "rate_limited", "API gateway rate limit exceeded.");
}

export function validateApiVersion(request: Request) {
  const version = request.headers.get("x-api-version");
  if (version && version !== "1" && version !== "v1") {
    throw new ApiError(400, "unsupported_version", "Supported API versions: v1.");
  }
}
