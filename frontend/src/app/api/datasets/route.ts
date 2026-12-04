import { withAuthenticatedUser, readJson, readQuery, success } from "@/lib/api/http";
import { datasetCreateSchema, datasetListSchema } from "@/lib/api/schemas";
import { createDataset, listDatasets } from "@/lib/services/datasets";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, datasetListSchema);
    return success(await listDatasets(ownerId, query));
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const input = await readJson(request, datasetCreateSchema);
    return success(await createDataset(ownerId, input), 201);
  });
}
