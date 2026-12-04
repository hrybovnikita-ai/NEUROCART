import { withAuthenticatedUser, readJson, readQuery, success } from "@/lib/api/http";
import { orderCreateSchema, orderListSchema } from "@/lib/api/schemas";
import { createOrder, listOrders } from "@/lib/services/orders";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, orderListSchema);
    return success(await listOrders(ownerId, query));
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const input = await readJson(request, orderCreateSchema);
    return success(await createOrder(ownerId, input), 201);
  });
}
