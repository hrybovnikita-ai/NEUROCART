import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const txMock = vi.hoisted(() => ({
  customer: { findFirst: vi.fn() },
  product: { findMany: vi.fn(), updateMany: vi.fn() },
  order: { create: vi.fn(), findFirstOrThrow: vi.fn() },
  orderItem: { createMany: vi.fn() },
}));

const inventoryTransactionMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/services/transaction", () => ({
  inventoryTransaction: inventoryTransactionMock,
}));

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { createOrder } from "@/lib/services/orders";

describe("order inventory rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    inventoryTransactionMock.mockImplementation(async (work) => work(txMock));
  });

  it("rejects orders when stock cannot be decremented atomically", async () => {
    txMock.customer.findFirst.mockResolvedValue({ id: "customer-1" });
    txMock.product.findMany.mockResolvedValue([
      {
        id: "product-1",
        name: "Jacket",
        sku: "JACKET",
        price: new Prisma.Decimal("10.00"),
      },
    ]);
    txMock.order.create.mockResolvedValue({ id: "order-1" });
    txMock.product.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      createOrder("owner-a", {
        customerId: "customer-1",
        items: [{ productId: "product-1", quantity: 2 }],
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: "insufficient_stock",
    });
    expect(txMock.orderItem.createMany).not.toHaveBeenCalled();
  });
});