import { z } from "zod";
import { ApiError, readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import {
  createScheduledTask,
  deleteScheduledTask,
  listScheduledTasks,
  setScheduledTaskEnabled,
  tickScheduledTasks,
} from "@/lib/services/scheduler";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const items = await listScheduledTasks(ownerId);
    return success({ items });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        action: z.enum(["create", "enable", "disable", "delete", "tick"]).default("create"),
        id: z.string().optional(),
        name: z.string().optional(),
        cron: z.string().optional(),
        jobKind: z.string().optional(),
        payload: z.record(z.string(), z.unknown()).optional(),
        enabled: z.boolean().optional(),
      }),
    );
    if (body.action === "tick") {
      const result = await tickScheduledTasks();
      return success(result);
    }
    if (body.action === "create") {
      const task = await createScheduledTask(ownerId, body);
      return success({ task }, 201);
    }
    if (!body.id) throw new ApiError(400, "validation_error", "id is required");
    if (body.action === "delete") return success(await deleteScheduledTask(ownerId, body.id));
    if (body.action === "enable" || body.action === "disable") {
      return success(await setScheduledTaskEnabled(ownerId, body.id, body.action === "enable"));
    }
    throw new ApiError(400, "validation_error", "Unsupported action");
  });
}
