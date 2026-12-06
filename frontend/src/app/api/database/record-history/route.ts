import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError, readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import {
  captureRecordRevision,
  compareRecordRevisions,
  getRecordRevision,
  listRecordRevisions,
} from "@/lib/services/record-history";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (id) return success({ revision: await getRecordRevision(ownerId, id) });
    const entityType = url.searchParams.get("entityType");
    const entityId = url.searchParams.get("entityId");
    if (!entityType || !entityId) {
      throw new ApiError(400, "validation_error", "entityType and entityId are required.");
    }
    const limit = Number(url.searchParams.get("limit") ?? "50");
    const items = await listRecordRevisions(ownerId, entityType, entityId, limit);
    return success({ items });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        action: z.enum(["capture", "compare"]).default("capture"),
        entityType: z.string().optional(),
        entityId: z.string().optional(),
        snapshot: z.record(z.string(), z.unknown()).optional(),
        revisionAction: z.string().optional(),
        leftId: z.string().optional(),
        rightId: z.string().optional(),
      }),
    );
    if (body.action === "compare") {
      if (!body.leftId || !body.rightId) {
        throw new ApiError(400, "validation_error", "leftId and rightId are required.");
      }
      return success({ comparison: await compareRecordRevisions(ownerId, body.leftId, body.rightId) });
    }
    if (!body.entityType || !body.entityId || !body.snapshot) {
      throw new ApiError(400, "validation_error", "entityType, entityId, and snapshot are required.");
    }
    const revision = await captureRecordRevision({
      ownerId,
      entityType: body.entityType,
      entityId: body.entityId,
      snapshot: body.snapshot as Prisma.InputJsonValue,
      action: body.revisionAction ?? "update",
    });
    return success({ revision }, 201);
  });
}