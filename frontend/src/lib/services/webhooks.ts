import { createHmac, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { enqueueBullJob, ensureBullWorker, registerBullHandler } from "@/lib/queue";

const urlSchema = z.string().url().refine(
  (value) =>
    value.startsWith("https://") ||
    value.startsWith("http://localhost") ||
    value.startsWith("http://127.0.0.1"),
  { message: "Webhook URL must be https or localhost." },
);

export const WEBHOOK_EVENTS = [
  "product.created",
  "product.updated",
  "order.created",
  "order.updated",
  "customer.created",
  "report.generated",
  "backup.completed",
  "ai.prediction",
  "scheduler.fired",
  "schema.snapshot",
  "record.revision",
  "file.uploaded",
  "file.deleted",
  "ai.drift.detected",
  "ai.neural.saved",
  "qa.bug.reported",
  "resource.limit.hit",
] as const;

const DEFAULT_MAX_ATTEMPTS = 5;
let retryHandlerReady = false;

async function ensureRetryHandler() {
  if (retryHandlerReady) return;
  retryHandlerReady = true;
  registerBullHandler("webhook.retry", async (data) => {
    const deliveryId = typeof data.deliveryId === "string" ? data.deliveryId : null;
    if (deliveryId) await retryWebhookDelivery(deliveryId);
  });
  await ensureBullWorker();
}

export async function listWebhooks(ownerId: string) {
  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    include: {
      deliveries: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          event: true,
          status: true,
          responseCode: true,
          attempts: true,
          nextRetryAt: true,
          createdAt: true,
        },
      },
    },
  });
  return endpoints.map((endpoint) => ({
    id: endpoint.id,
    name: endpoint.name,
    url: endpoint.url,
    events: endpoint.events,
    isActive: endpoint.isActive,
    createdAt: endpoint.createdAt.toISOString(),
    recentDeliveries: endpoint.deliveries.map((delivery) => ({
      ...delivery,
      nextRetryAt: delivery.nextRetryAt?.toISOString() ?? null,
      createdAt: delivery.createdAt.toISOString(),
    })),
  }));
}

export async function createWebhook(
  ownerId: string,
  input: { name: string; url: string; events: string[] },
) {
  const url = urlSchema.parse(input.url);
  const events = input.events.filter((event) =>
    (WEBHOOK_EVENTS as readonly string[]).includes(event),
  );
  if (events.length === 0) {
    throw new ApiError(400, "invalid_webhook", "Select at least one supported event.");
  }
  const secret = randomBytes(24).toString("hex");
  const endpoint = await prisma.webhookEndpoint.create({
    data: {
      ownerId,
      name: input.name.trim().slice(0, 80) || "Webhook",
      url,
      secret,
      events,
      updatedAt: new Date(),
    },
  });
  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "webhook.create",
    resource: "WebhookEndpoint",
    resourceId: endpoint.id,
    metadata: { events },
  });
  return {
    id: endpoint.id,
    name: endpoint.name,
    url: endpoint.url,
    events: endpoint.events,
    secret,
    isActive: endpoint.isActive,
  };
}

export async function deleteWebhook(ownerId: string, id: string) {
  const existing = await prisma.webhookEndpoint.findFirst({ where: { id, ownerId } });
  if (!existing) throw new ApiError(404, "not_found", "Webhook not found.");
  await prisma.webhookEndpoint.delete({ where: { id } });
  await writeAuditLog({
    ownerId,
    actorId: ownerId,
    action: "webhook.delete",
    resource: "WebhookEndpoint",
    resourceId: id,
  });
  return { deleted: true };
}

function signPayload(secret: string, body: string) {
  return createHmac("sha256", secret).update(body).digest("hex");
}

function backoffMs(attempt: number) {
  return Math.min(5 * 60_000, 2_000 * 2 ** Math.max(attempt - 1, 0));
}

async function scheduleRetry(deliveryId: string, attempt: number) {
  await ensureRetryHandler();
  const delay = backoffMs(attempt);
  const nextRetryAt = new Date(Date.now() + delay);
  await prisma.webhookDelivery.update({
    where: { id: deliveryId },
    data: { status: "retrying", nextRetryAt },
  });
  const queued = await enqueueBullJob(
    "webhook.retry",
    { deliveryId },
    { delay, attempts: 1, jobId: `webhook-retry-${deliveryId}-${attempt}` },
  );
  if (!queued) {
    setTimeout(() => {
      void retryWebhookDelivery(deliveryId);
    }, delay);
  }
}

async function deliverOnce(input: {
  url: string;
  secret: string;
  event: string;
  body: string;
}) {
  const signature = signPayload(input.secret, input.body);
  const response = await fetch(input.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-neurocart-event": input.event,
      "x-neurocart-signature": signature,
      "user-agent": "NEUROCART-Webhooks/1.0",
    },
    body: input.body,
    signal: AbortSignal.timeout(8_000),
  });
  const responseBody = (await response.text()).slice(0, 2_000);
  return {
    ok: response.ok,
    responseCode: response.status,
    responseBody,
    error: response.ok ? null : `HTTP ${response.status}`,
  };
}

export async function retryWebhookDelivery(deliveryId: string) {
  const delivery = await prisma.webhookDelivery.findUnique({
    where: { id: deliveryId },
    include: { endpoint: true },
  });
  if (!delivery || !delivery.endpoint.isActive) return { skipped: true };
  if (delivery.status === "delivered") return { skipped: true };
  if (delivery.attempts >= delivery.maxAttempts) {
    await prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: { status: "dead", nextRetryAt: null },
    });
    return { dead: true };
  }

  const body = JSON.stringify(delivery.payload);
  let result: Awaited<ReturnType<typeof deliverOnce>>;
  try {
    result = await deliverOnce({
      url: delivery.endpoint.url,
      secret: delivery.endpoint.secret,
      event: delivery.event,
      body,
    });
  } catch (cause) {
    result = {
      ok: false,
      responseCode: 0,
      responseBody: "",
      error: cause instanceof Error ? cause.message : String(cause),
    };
  }

  const attempts = delivery.attempts + 1;
  if (result.ok) {
    await prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        status: "delivered",
        attempts,
        responseCode: result.responseCode,
        responseBody: result.responseBody,
        error: null,
        nextRetryAt: null,
        deliveredAt: new Date(),
      },
    });
    return { delivered: true, attempts };
  }

  await prisma.webhookDelivery.update({
    where: { id: deliveryId },
    data: {
      status: attempts >= delivery.maxAttempts ? "dead" : "failed",
      attempts,
      responseCode: result.responseCode,
      responseBody: result.responseBody,
      error: result.error,
      nextRetryAt: null,
    },
  });

  if (attempts < delivery.maxAttempts) {
    await scheduleRetry(deliveryId, attempts);
  }
  return { failed: true, attempts };
}

export async function dispatchWebhookEvent(
  ownerId: string,
  event: (typeof WEBHOOK_EVENTS)[number],
  payload: Record<string, unknown>,
) {
  await ensureRetryHandler();
  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { ownerId, isActive: true, events: { has: event } },
    take: 20,
  });
  const results = [];
  for (const endpoint of endpoints) {
    const body = JSON.stringify({
      id: randomBytes(8).toString("hex"),
      event,
      createdAt: new Date().toISOString(),
      data: payload,
    });

    let status = "failed";
    let responseCode: number | null = null;
    let responseBody: string | null = null;
    let error: string | null = null;
    try {
      const result = await deliverOnce({
        url: endpoint.url,
        secret: endpoint.secret,
        event,
        body,
      });
      responseCode = result.responseCode;
      responseBody = result.responseBody;
      error = result.error;
      status = result.ok ? "delivered" : "failed";
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }

    const delivery = await prisma.webhookDelivery.create({
      data: {
        ownerId,
        endpointId: endpoint.id,
        event,
        payload: JSON.parse(body) as Prisma.InputJsonValue,
        status,
        attempts: 1,
        maxAttempts: DEFAULT_MAX_ATTEMPTS,
        responseCode,
        responseBody,
        error,
        deliveredAt: status === "delivered" ? new Date() : null,
      },
    });

    if (status !== "delivered") {
      await scheduleRetry(delivery.id, 1);
    }
    results.push({ endpointId: endpoint.id, deliveryId: delivery.id, status });
  }
  return results;
}
