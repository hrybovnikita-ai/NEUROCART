import { withAuthenticatedUser, readJson, success } from "@/lib/api/http";
import { customerUpdateSchema } from "@/lib/api/schemas";
import { deleteCustomer, getCustomer, updateCustomer } from "@/lib/services/customers";

type RouteContext = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    return success(await getCustomer(ownerId, id));
  });
}

export function PATCH(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    const input = await readJson(request, customerUpdateSchema);
    return success(await updateCustomer(ownerId, id, input));
  });
}

export function DELETE(request: Request, { params }: RouteContext) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const { id } = await params;
    return success(await deleteCustomer(ownerId, id));
  });
}
