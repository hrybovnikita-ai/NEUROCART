import { z } from "zod";
import { readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { runSentimentAnalysis } from "@/lib/services/sentiment";

const bodySchema = z
  .object({
    items: z
      .array(
        z.object({
          id: z.string().optional(),
          text: z.string().trim().min(1).max(2000),
        }),
      )
      .max(200)
      .optional(),
  })
  .strict();

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(request, bodySchema);
    return success(await runSentimentAnalysis(ownerId, body.items));
  });
}
