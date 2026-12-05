import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  product: {
    findFirst: vi.fn(),
    delete: vi.fn(),
  },
  orderItem: { count: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { deleteProduct } from "@/lib/services/products";

describe("deleteProduct integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks deletion when order items reference the product", async () => {
    prismaMock.product.findFirst.mockResolvedValue({ id: "product-1" });
    prismaMock.orderItem.count.mockResolvedValue(2);

    await expect(deleteProduct("owner-a", "product-1")).rejects.toMatchObject({
      status: 409,
      code: "conflict",
    });
    expect(prismaMock.product.delete).not.toHaveBeenCalled();
  });

  it("deletes unreferenced products with the owner composite key", async () => {
    prismaMock.product.findFirst.mockResolvedValue({ id: "product-1" });
    prismaMock.orderItem.count.mockResolvedValue(0);
    prismaMock.product.delete.mockResolvedValue({ id: "product-1" });

    await expect(deleteProduct("owner-a", "product-1")).resolves.toEqual({ deleted: true });
    expect(prismaMock.product.delete).toHaveBeenCalledWith({
      where: { ownerId_id: { ownerId: "owner-a", id: "product-1" } },
    });
  });
});