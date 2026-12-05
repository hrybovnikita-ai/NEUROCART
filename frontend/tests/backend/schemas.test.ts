import { describe, expect, it } from "vitest";
import {
  orderCreateSchema,
  productCreateSchema,
  productListSchema,
} from "../../src/lib/api/schemas";

describe("API schemas", () => {
  it("applies safe pagination defaults and rejects oversized pages", () => {
    expect(productListSchema.parse({})).toMatchObject({ page: 1, limit: 20 });
    expect(productListSchema.safeParse({ page: "0" }).success).toBe(false);
    expect(productListSchema.safeParse({ limit: "101" }).success).toBe(false);
  });

  it("rejects negative inventory and malformed product input", () => {
    const result = productCreateSchema.safeParse({
      name: "  Jacket ",
      sku: "JACKET-1",
      price: 99.95,
      stock: -1,
    });
    expect(result.success).toBe(false);
    expect(productCreateSchema.safeParse({
      name: "Jacket",
      sku: "JACKET-2",
      price: 12.999,
      stock: 1,
    }).success).toBe(false);
  });

  it("requires unique order product lines with positive quantities", () => {
    const result = orderCreateSchema.safeParse({
      customerId: "customer-1",
      items: [
        { productId: "product-1", quantity: 1 },
        { productId: "product-1", quantity: 2 },
      ],
    });
    expect(result.success).toBe(false);
  });
});
