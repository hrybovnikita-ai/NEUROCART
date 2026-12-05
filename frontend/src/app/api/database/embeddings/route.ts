import { z } from "zod";
import { readJson, readQuery, success, withAuthenticatedUser } from "@/lib/api/http";
import { rebuildOwnerEmbeddings, semanticProductSearch } from "@/lib/embeddings";

const searchSchema = z.object({
  q: z.string().trim().min(1).max(200),
  limit: z.coerce.number().int().min(1).max(50).default(8),
});

const rebuildSchema = z.object({
  action: z.literal("rebuild"),
});

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, searchSchema);
    const items = await semanticProductSearch(ownerId, query.q, query.limit);
    return success({ items, model: "local-hash-v1" });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    await readJson(request, rebuildSchema);
    const result = await rebuildOwnerEmbeddings(ownerId);
    return success(result, 202);
  });
}
