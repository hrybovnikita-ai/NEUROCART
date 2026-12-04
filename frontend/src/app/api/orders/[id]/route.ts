import { withAuthenticatedUser, readJson, success } from "@/lib/api/http";
import { orderUpdateSchema } from "@/lib/api/schemas";
import { deleteOrder, getOrder, updateOrderStatus } from "@/lib/services/orders";

type RouteContext = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    return success(await getOrder(ownerId, id));
  });
}

export function PATCH(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    const { status } = await readJson(request, orderUpdateSchema);
    return success(await updateOrderStatus(ownerId, id, status));
  });
}

export function DELETE(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    return success(await deleteOrder(ownerId, id));
  });
}
