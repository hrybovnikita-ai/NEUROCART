import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { runAutoMLStudio } from "@/lib/services/automl";

const bodySchema = z
  .object({
    labelKey: z.string().trim().min(1).max(64).optional(),
    rows: z
      .array(z.record(z.string(), z.union([z.string(), z.number()])))
      .max(2000)
      .optional(),
  })
  .strict();

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, bodySchema);
    return success(await runAutoMLStudio(ownerId, body.rows, body.labelKey ?? "label"));
  });
}
