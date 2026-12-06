import { z } from "zod";
import { auth } from "@/lib/auth";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { createBugReport, listBugReports } from "@/lib/services/bug-reporter";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const items = await listBugReports(ownerId);
    return success({ items });
  });
}

export async function POST(request: Request) {
  const body = await readJson(
    request,
    z.object({
      title: z.string(),
      message: z.string(),
      severity: z.enum(["low", "medium", "high", "critical"]).optional(),
      source: z.enum(["client", "e2e", "api", "worker"]).optional(),
      stack: z.string().optional(),
      route: z.string().optional(),
      userAgent: z.string().optional(),
      metadata: z.record(z.string(), z.unknown()).optional(),
    }),
  );
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  const ownerId = session?.user?.id ?? null;
  const report = await createBugReport(ownerId, {
    ...body,
    userAgent: body.userAgent ?? request.headers.get("user-agent") ?? undefined,
  });
  return success({ report }, 201);
}
