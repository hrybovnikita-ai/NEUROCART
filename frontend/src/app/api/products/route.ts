import { withAuthenticatedUser, readJson, readQuery, success } from "@/lib/api/http";
import { productCreateSchema, productListSchema } from "@/lib/api/schemas";
import { createProduct, listProducts } from "@/lib/services/products";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const query = readQuery(request, productListSchema);
    return success(await listProducts(ownerId, query));
  });
}

export function POST(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const input = await readJson(request, productCreateSchema);
    return success(await createProduct(ownerId, input), 201);
  });
}
