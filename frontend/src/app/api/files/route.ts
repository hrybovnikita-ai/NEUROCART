import { z } from "zod";
import { ApiError, readJson, success, withAuthenticatedUser } from "@/lib/api/http";
import { deleteFile, listFiles, readFileContent, storeFile } from "@/lib/services/files";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (id) {
      return success({ file: await readFileContent(ownerId, id) });
    }
    const items = await listFiles(ownerId);
    return success({ items });
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const body = await readJson(
      request,
      z.object({
        action: z.enum(["upload", "delete", "download"]).default("upload"),
        id: z.string().optional(),
        name: z.string().optional(),
        mimeType: z.string().optional(),
        contentBase64: z.string().optional(),
        category: z.string().optional(),
      }),
    );
    if (body.action === "delete") {
      if (!body.id) throw new ApiError(400, "validation_error", "id required");
      return success(await deleteFile(ownerId, body.id));
    }
    if (body.action === "download") {
      if (!body.id) throw new ApiError(400, "validation_error", "id required");
      return success({ file: await readFileContent(ownerId, body.id) });
    }
    const asset = await storeFile(ownerId, body);
    return success({ asset }, 201);
  });
}
