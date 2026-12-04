import { withAuthenticatedUser, readJson, readQuery, success } from "@/lib/api/http";
import { customerCreateSchema, customerListSchema } from "@/lib/api/schemas";
import { createCustomer, listCustomers } from "@/lib/services/customers";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, customerListSchema);
    return success(await listCustomers(ownerId, query));
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const input = await readJson(request, customerCreateSchema);
    return success(await createCustomer(ownerId, input), 201);
  });
}
