import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import {
  captureSchemaSnapshot,
  compareSchemaSnapshots,
  listSchemaSnapshots,
} from "@/lib/services/schema-history";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const items = await listSchemaSnapshots(ownerId);
    return success({ items });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        action: z.enum(["capture", "compare"]).default("capture"),
        label: z.string().trim().min(2).max(80).optional(),
        leftId: z.string().optional(),
        rightId: z.string().optional(),
      }),
    );
    if (body.action === "compare") {
      const comparison = await compareSchemaSnapshots(ownerId, body.leftId!, body.rightId!);
      return success({ comparison });
    }
    const snapshot = await captureSchemaSnapshot(ownerId, body.label ?? "manual");
    return success({ snapshot }, 201);
  });
}
