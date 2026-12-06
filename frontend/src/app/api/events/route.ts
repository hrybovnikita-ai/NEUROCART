import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { PLATFORM_EVENTS } from "@/lib/events/catalog";
import { emitPlatformEvent, listOwnerEvents } from "@/lib/events/emit";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const items = await listOwnerEvents(ownerId);
    return success({ catalog: PLATFORM_EVENTS, items });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        eventType: z.enum(PLATFORM_EVENTS),
        payload: z.record(z.string(), z.unknown()).default({}),
      }),
    );
    const event = await emitPlatformEvent(ownerId, body.eventType, body.payload);
    return success({ event }, 201);
  });
}
