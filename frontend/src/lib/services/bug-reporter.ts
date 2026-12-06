import { Prisma } from "@prisma/client";
import { z } from "zod";
import { emitPlatformEvent } from "@/lib/events/emit";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const reportSchema = z.object({
  title: z.string().trim().min(3).max(160),
  message: z.string().trim().min(3).max(4000),
  severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  source: z.enum(["client", "e2e", "api", "worker"]).default("client"),
  stack: z.string().max(8000).optional(),
  route: z.string().max(300).optional(),
  userAgent: z.string().max(400).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function createBugReport(ownerId: string | null, input: unknown) {
  const data = reportSchema.parse(input);
  const report = await prisma.bugReport.create({
    data: {
      ownerId: ownerId ?? null,
      title: data.title,
      message: data.message,
      severity: data.severity,
      source: data.source,
      stack: data.stack,
      route: data.route,
      userAgent: data.userAgent,
      metadata: (data.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
    },
  });

  if (ownerId) {
    await writeAuditLog({
      ownerId,
      actorId: ownerId,
      action: "qa.bug.reported",
      resource: "BugReport",
      resourceId: report.id,
      metadata: { severity: data.severity, source: data.source },
    });
    await emitPlatformEvent(ownerId, "qa.bug.reported", {
      reportId: report.id,
      severity: data.severity,
      title: data.title,
    });
  }

  return report;
}

export async function listBugReports(ownerId: string) {
  return prisma.bugReport.findMany({
    where: { OR: [{ ownerId }, { ownerId: null }] },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
