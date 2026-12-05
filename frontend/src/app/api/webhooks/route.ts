import { z } from "zod";
import { ApiError, readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { WEBHOOK_EVENTS, createWebhook, deleteWebhook, listWebhooks } from "@/lib/services/webhooks";

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  url: z.string().url(),
  events: z.array(z.string()).min(1).max(20),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const items = await listWebhooks(ownerId);
    return success({ items, supportedEvents: WEBHOOK_EVENTS });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, createSchema);
    const endpoint = await createWebhook(ownerId, body);
    return success(endpoint, 201);
  });
}

export function DELETE(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) throw new ApiError(400, "invalid_request", "Webhook id is required.");
    const result = await deleteWebhook(ownerId, id);
    return success(result);
  });
}
