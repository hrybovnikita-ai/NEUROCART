import { success, withAuthenticatedUser } from "@/lib/api/http";
import { listAiModels } from "@/lib/services/ai-platform";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const models = await listAiModels(ownerId);
    return success({
      items: models.map((model) => ({
        id: model.id,
        key: model.key,
        name: model.name,
        framework: model.framework,
        version: model.version,
        status: model.status,
        metrics: model.metrics,
        artifactPath: model.artifactPath,
        trainedAt: model.trainedAt?.toISOString() ?? null,
        updatedAt: model.updatedAt.toISOString(),
      })),
    });
  });
}
