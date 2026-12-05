import { z } from "zod";
import { callAIEngine } from "@/lib/ai-engine";
import { ApiError, readQuery, withAuthenticatedUser, success } from "@/lib/api/http";
import { visualSearchQuerySchema } from "@/lib/api/schemas";
import { recordAiPrediction } from "@/lib/services/workspace";

const visualSearchResponseSchema = z.object({
  engine: z.string(),
  model: z.string(),
  framework: z.string(),
  totalResults: z.number().int().nonnegative(),
  confidence: z.number().finite().min(0).max(100).optional(),
  results: z.array(z.object({
    product: z.string(),
    image: z.string(),
    similarity: z.number().finite().min(0).max(100),
    confidence: z.number().finite().min(0).max(100).optional(),
  })),
});

const maximumImageBytes = 8 * 1024 * 1024;
const supportedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError(400, "invalid_multipart", "Upload an image using multipart form data.");
    }

    const image = form.get("image");
    if (!(image instanceof File)) {
      throw new ApiError(400, "image_required", "Choose an image to search.");
    }
    if (!supportedImageTypes.has(image.type)) {
      throw new ApiError(415, "unsupported_image", "Upload a JPEG, PNG, or WebP image.");
    }
    if (image.size > maximumImageBytes) {
      throw new ApiError(413, "image_too_large", "The image must be 8 MB or smaller.");
    }

    const { topK } = readQuery(request, visualSearchQuerySchema);
    const payload = new FormData();
    payload.append("image", image, image.name);
    const results = await callAIEngine(
      `/visual-search?top_k=${topK}`,
      { method: "POST", body: payload },
      visualSearchResponseSchema,
      60_000,
    );
    await recordAiPrediction(ownerId, {
      kind: "visual-search",
      model: "local-ai-engine",
      input: { topK, fileName: image.name, bytes: image.size },
      output: {
        confidence: results.confidence ?? results.results[0]?.confidence ?? null,
        results: results.results.map((item) => ({
          product: item.product,
          similarity: item.similarity,
          confidence: item.confidence ?? item.similarity,
        })),
      },
    });
    return success(results);
  });
}
