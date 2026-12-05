import { success, withAuthenticatedUser } from "@/lib/api/http";
import { listTrainingDatasets } from "@/lib/services/ai-platform";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const items = await listTrainingDatasets(ownerId);
    return success({
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        purpose: item.purpose,
        source: item.source,
        rowCount: item.rowCount,
        featureSchema: item.featureSchema,
        createdAt: item.createdAt.toISOString(),
      })),
    });
  });
}
