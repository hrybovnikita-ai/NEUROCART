import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { resourceSnapshot, updateQuota } from "@/lib/services/resources";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    return success(await resourceSnapshot(ownerId));
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        maxCpuPercent: z.number().int().optional(),
        maxRamMb: z.number().int().optional(),
        maxTrainJobs: z.number().int().optional(),
        maxFileBytes: z.number().int().optional(),
        maxScheduled: z.number().int().optional(),
      }),
    );
    const quota = await updateQuota(ownerId, body);
    return success({ quota, snapshot: await resourceSnapshot(ownerId) });
  });
}
