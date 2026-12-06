import { Prisma } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { isPlatformEvent, type PlatformEvent } from "@/lib/events/catalog";
import { prisma } from "@/lib/prisma";
import { dispatchWebhookEvent, WEBHOOK_EVENTS } from "@/lib/services/webhooks";

export async function emitPlatformEvent(
  ownerId: string,
  eventType: PlatformEvent | string,
  payload: Record<string, unknown>,
) {
  if (!isPlatformEvent(eventType)) {
    throw new Error(`Unknown platform event: ${eventType}`);
  }

  const envelope = {
    eventType,
    occurredAt: new Date().toISOString(),
    ...payload,
  };

  const outbox = await prisma.eventOutbox.create({
    data: {
      ownerId,
      eventType,
      payload: envelope as Prisma.InputJsonValue,
      status: "pending",
    },
  });

  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: `event.${eventType}`,
    resource: "EventOutbox",
    resourceId: outbox.id,
    metadata: { eventType },
  });

  try {
    await dispatchWebhookEvent(ownerId, eventType as (typeof WEBHOOK_EVENTS)[number], envelope);
    await prisma.eventOutbox.update({
      where: { id: outbox.id },
      data: { status: "published", publishedAt: new Date(), attempts: { increment: 1 } },
    });
  } catch {
    await prisma.eventOutbox.update({
      where: { id: outbox.id },
      data: { status: "failed", attempts: { increment: 1 } },
    });
  }

  return outbox;
}

export async function listOwnerEvents(ownerId: string, limit = 50) {
  return prisma.eventOutbox.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
  });
}
