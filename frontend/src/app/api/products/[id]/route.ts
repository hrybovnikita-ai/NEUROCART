import { withAuthenticatedUser, readJson, success } from "@/lib/api/http";
import { productUpdateSchema } from "@/lib/api/schemas";
import { deleteProduct, getProduct, updateProduct } from "@/lib/services/products";

type RouteContext = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    return success(await getProduct(ownerId, id));
  });
}

export function PATCH(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    const input = await readJson(request, productUpdateSchema);
    return success(await updateProduct(ownerId, id, input));
  });
}

export function DELETE(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    return success(await deleteProduct(ownerId, id));
  });
}
