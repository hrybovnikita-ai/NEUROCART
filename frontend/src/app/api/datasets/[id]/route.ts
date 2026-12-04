import { withAuthenticatedUser, readJson, success } from "@/lib/api/http";
import { datasetUpdateSchema } from "@/lib/api/schemas";
import { deleteDataset, getDataset, updateDataset } from "@/lib/services/datasets";

type RouteContext = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    return success(await getDataset(ownerId, id));
  });
}

export function PATCH(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    const input = await readJson(request, datasetUpdateSchema);
    return success(await updateDataset(ownerId, id, input));
  });
}

export function DELETE(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    return success(await deleteDataset(ownerId, id));
  });
}
