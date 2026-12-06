import { Prisma } from "@prisma/client";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type ZodType } from "zod";
import { isAdminAccount } from "@/lib/admin";
import {
  createRequestId,
  enforceGatewayRateLimit,
  gatewayHeaders,
  validateApiVersion,
} from "@/lib/api-gateway";
import { auth } from "@/lib/auth";
import { recordApiCall } from "@/lib/api-monitor";
import { log } from "@/lib/logging";
import { prisma } from "@/lib/prisma";
import { getRedis } from "@/lib/redis";
import { withApiSpan } from "@/lib/telemetry";
import "@/lib/job-handlers";

type AuthenticatedHandler = (ownerId: string) => Promise<Response>;
type AdminHandler = (admin: { id: string; email: string; role: string }) => Promise<Response>;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;
const RATE_BUCKET_CAP = 5_000;

function enforceMemoryRateLimit(ownerId: string) {
  const now = Date.now();
  for (const [key, value] of rateBuckets) if (value.resetAt <= now) rateBuckets.delete(key);
  if (rateBuckets.size > RATE_BUCKET_CAP) {
    let overflow = rateBuckets.size - RATE_BUCKET_CAP;
    for (const key of rateBuckets.keys()) {
      rateBuckets.delete(key);
      overflow -= 1;
      if (overflow <= 0) break;
    }
  }
  const bucket = rateBuckets.get(ownerId);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(ownerId, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return;
  }
  bucket.count += 1;
  if (bucket.count > RATE_LIMIT) {
    throw new ApiError(429, "rate_limited", "Too many requests. Try again in a minute.");
  }
}

async function enforceRateLimit(ownerId: string) {
  const redis = await getRedis();
  if (!redis) {
    enforceMemoryRateLimit(ownerId);
    return;
  }
  try {
    const key = `nc:rate:${ownerId}`;
    const count = Number(await redis.eval(
      "local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end; return n",
      { keys: [key], arguments: [String(RATE_WINDOW_MS)] },
    ));
    if (count > RATE_LIMIT) {
      throw new ApiError(429, "rate_limited", "Too many requests. Try again in a minute.");
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    enforceMemoryRateLimit(ownerId);
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function withAuthenticatedUser(
  request: Request,
  handler: AuthenticatedHandler
): Promise<Response> {
  const started = Date.now();
  const path = new URL(request.url).pathname;
  const requestId = createRequestId(request);
  return withApiSpan(
    `HTTP ${request.method} ${path}`,
    { "http.method": request.method, "http.route": path, "http.request_id": requestId },
    async (span) => {
      let ownerId: string | undefined;
      let status = 500;
      try {
        validateApiVersion(request);
        const session = await auth.api.getSession({
          headers: request.headers,
          query: { disableCookieCache: true },
        });
        if (!session) throw new ApiError(401, "unauthorized", "Sign in is required.");
        ownerId = session.user.id;
        span.setAttribute("enduser.id", ownerId);
        if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
          const origin = request.headers.get("origin");
          const expected = new URL(process.env.BETTER_AUTH_URL ?? request.url).origin;
          if ((origin && origin !== expected) || request.headers.get("sec-fetch-site") === "cross-site") {
            throw new ApiError(403, "forbidden_origin", "Cross-site changes are not allowed.");
          }
        }
        await enforceGatewayRateLimit(
          { requestId, route: path, method: request.method, ownerId: session.user.id },
          RATE_LIMIT,
          RATE_WINDOW_MS,
        );
        await enforceRateLimit(session.user.id);
        log.info("api_request", {
          ownerId: session.user.id,
          method: request.method,
          path,
          requestId,
        });
        const response = await handler(session.user.id);
        status = response.status;
        span.setAttribute("http.status_code", status);
        for (const [key, value] of Object.entries(
          gatewayHeaders({ requestId, route: path, method: request.method, ownerId }),
        )) {
          response.headers.set(key, value);
        }
        return response;
      } catch (error) {
        unstable_rethrow(error);
        const response = errorResponse(error);
        status = response.status;
        span.setAttribute("http.status_code", status);
        for (const [key, value] of Object.entries(
          gatewayHeaders({ requestId, route: path, method: request.method, ownerId }),
        )) {
          response.headers.set(key, value);
        }
        return response;
      } finally {
        recordApiCall({
          path,
          method: request.method,
          status,
          durationMs: Date.now() - started,
          ownerId,
        });
      }
    },
  );
}

export async function withAdminUser(
  request: Request,
  handler: AdminHandler,
): Promise<Response> {
  return withAuthenticatedUser(request, async (ownerId) => {
    const user = await prisma.user.findUnique({
      where: { id: ownerId },
      select: { id: true, email: true, role: true },
    });
    if (!user || !isAdminAccount(user)) {
      throw new ApiError(403, "forbidden", "Administrator access is required for database operations.");
    }
    return handler({ id: user.id, email: user.email, role: user.role });
  });
}

export async function readJson<T>(
  request: Request,
  schema: ZodType<T>
): Promise<T> {
  let body: unknown;
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new ApiError(415, "unsupported_media_type", "Use application/json for this request.");
  }
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new ApiError(400, "invalid_json", "A JSON body is required.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1024 * 1024) {
        await reader.cancel();
        throw new ApiError(413, "body_too_large", "JSON requests are limited to 1 MB.");
      }
      chunks.push(value);
    }
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "invalid_json", "Request body must be valid JSON.");
  }
  return schema.parse(body);
}

export function readQuery<T>(request: Request, schema: ZodType<T>): T {
  return schema.parse(Object.fromEntries(new URL(request.url).searchParams));
}

const noStoreHeaders = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
};

export function success<T>(data: T, status = 200): Response {
  return Response.json(data, { status, headers: noStoreHeaders });
}

export function cachedSuccess<T>(data: T, maxAgeSeconds = 15, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      ...noStoreHeaders,
      "Cache-Control": `private, max-age=${maxAgeSeconds}, stale-while-revalidate=${maxAgeSeconds * 2}`,
    },
  });
}

function jsonError(
  status: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>
): Response {
  return Response.json(
    { error: { code, message, ...extra } },
    { status, headers: noStoreHeaders }
  );
}

function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return jsonError(error.status, error.code, error.message);
  }

  if (error instanceof ZodError) {
    return jsonError(400, "validation_error", "Request validation failed.", {
      issues: error.issues.map(({ path, message }) => ({
        path: path.join("."),
        message,
      })),
    });
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return jsonError(503, "database_unavailable", "The database is temporarily unavailable.");
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = Array.isArray(error.meta?.target)
        ? error.meta.target.map(String).join(", ")
        : typeof error.meta?.target === "string"
          ? error.meta.target
          : null;
      return jsonError(
        409,
        "conflict",
        target
          ? `A resource with these values already exists (${target}).`
          : "A resource with these values already exists.",
        target ? { target } : undefined,
      );
    }
    if (error.code === "P2025") {
      return jsonError(404, "not_found", "The requested resource was not found.");
    }
    if (error.code === "P2003" || error.code === "P2014") {
      return jsonError(409, "conflict", "The change conflicts with related resources.");
    }
    if (error.code === "P1001" || error.code === "P1017") {
      return jsonError(503, "database_unavailable", "The database is temporarily unavailable.");
    }
  }

  log.error("api_request_failed", {
    name: error instanceof Error ? error.name : "UnknownError",
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack?.split("\n").slice(0, 6) : undefined,
  });
  return jsonError(500, "internal_error", "An unexpected error occurred.");
}
