import { prisma } from "@/lib/prisma";

export async function listAuditLogs(
  ownerId: string,
  options?: {
    action?: string;
    resource?: string;
    limit?: number;
    cursor?: string;
  },
) {
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);
  const rows = await prisma.auditLog.findMany({
    where: {
      ownerId,
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.resource ? { resource: options.resource } : {}),
      ...(options?.cursor ? { createdAt: { lt: new Date(options.cursor) } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      action: true,
      resource: true,
      resourceId: true,
      actorId: true,
      ipAddress: true,
      metadata: true,
      createdAt: true,
    },
  });

  return {
    items: rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
    nextCursor: rows.length === limit ? rows[rows.length - 1]?.createdAt.toISOString() : null,
  };
}

export async function auditLogStats(ownerId: string) {
  const [total, recent] = await Promise.all([
    prisma.auditLog.count({ where: { ownerId } }),
    prisma.auditLog.groupBy({
      by: ["action"],
      where: { ownerId, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      _count: { _all: true },
      orderBy: { _count: { action: "desc" } },
      take: 12,
    }),
  ]);
  return {
    total,
    last7DaysByAction: recent.map((row) => ({ action: row.action, count: row._count._all })),
  };
}
