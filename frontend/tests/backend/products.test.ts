import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  product: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { ApiError } from "../../src/lib/api/http";
import { getProduct, listProducts } from "../../src/lib/services/products";

describe("owner-scoped product service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("only finds products owned by the authenticated account", async () => {
    prismaMock.product.findFirst.mockResolvedValue(null);

    await expect(getProduct("owner-a", "product-b")).rejects.toMatchObject({
      status: 404,
      code: "not_found",
    } satisfies Partial<ApiError>);
    expect(prismaMock.product.findFirst).toHaveBeenCalledWith({
      where: { id: "product-b", ownerId: "owner-a" },
    });
  });

  it("filters and paginates only within the owner account", async () => {
    const rows = [{ id: "product-a", ownerId: "owner-a" }];
    prismaMock.product.findMany.mockResolvedValue(rows);
    prismaMock.product.count.mockResolvedValue(21);
    prismaMock.$transaction.mockImplementation((queries: Promise<unknown>[]) => Promise.all(queries));

    const result = await listProducts("owner-a", {
      page: 2,
      limit: 10,
      q: "jacket",
      category: "Clothing",
    });

    expect(prismaMock.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        ownerId: "owner-a",
        category: "Clothing",
        OR: expect.arrayContaining([
          { name: { contains: "jacket", mode: "insensitive" } },
        ]),
      }),
      skip: 10,
      take: 10,
    }));
    expect(result.pagination).toEqual({ page: 2, limit: 10, total: 21, totalPages: 3 });
  });
});
