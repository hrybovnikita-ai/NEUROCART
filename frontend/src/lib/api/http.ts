import { Prisma } from "@prisma/client";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type ZodType } from "zod";
import { auth } from "@/lib/auth";

type AuthenticatedHandler = (ownerId: string) => Promise<Response>;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;

function enforceRateLimit(ownerId: string) {
  const now = Date.now();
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
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) throw new ApiError(401, "unauthorized", "Sign in is required.");
    enforceRateLimit(session.user.id);
    console.info(JSON.stringify({
      event: "api_request",
      ownerId: session.user.id,
      method: request.method,
      path: new URL(request.url).pathname,
    }));
    return await handler(session.user.id);
  } catch (error) {
    unstable_rethrow(error);
    return errorResponse(error);
  }
}

export async function readJson<T>(
  request: Request,
  schema: ZodType<T>
): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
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
};

export function success<T>(data: T, status = 200): Response {
  return Response.json(data, { status, headers: noStoreHeaders });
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
      return jsonError(409, "conflict", "A resource with these values already exists.");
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

  console.error("API request failed", {
    name: error instanceof Error ? error.name : "UnknownError",
  });
  return jsonError(500, "internal_error", "An unexpected error occurred.");
}
