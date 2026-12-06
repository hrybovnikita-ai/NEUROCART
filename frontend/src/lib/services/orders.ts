import { randomUUID } from "node:crypto";
import { Prisma, type OrderStatus } from "@prisma/client";
import { ApiError } from "@/lib/api/http";
import type { PaginationQuery } from "@/lib/api/schemas";
import { prisma } from "@/lib/prisma";
import { captureRecordRevision } from "@/lib/services/record-history";
import { offset, pagination } from "./pagination";
import { inventoryTransaction } from "./transaction";

function orderRevisionSnapshot(order: {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  total: Prisma.Decimal | string | number;
  currency: string;
  customerId: string;
  orderedAt?: Date | null;
  updatedAt?: Date;
  items?: Array<{ productId: string; quantity: number; unitPrice: Prisma.Decimal | string | number; sku?: string | null }>;
}) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    total: String(order.total),
    currency: order.currency,
    customerId: order.customerId,
    orderedAt: order.orderedAt?.toISOString?.() ?? order.orderedAt ?? null,
    updatedAt: order.updatedAt?.toISOString?.() ?? undefined,
    items: (order.items ?? []).map((item) => ({
      productId: item.productId,
      sku: item.sku ?? null,
      quantity: item.quantity,
      unitPrice: String(item.unitPrice),
    })),
  } as Prisma.InputJsonValue;
}

type OrderListQuery = PaginationQuery & {
  status?: OrderStatus;
  customerId?: string;
  from?: Date;
  to?: Date;
};

const terminalStatuses: OrderStatus[] = ["CANCELLED", "REFUNDED"];

export async function listOrders(ownerId: string, query: OrderListQuery) {
  const where: Prisma.OrderWhereInput = {
    ownerId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.from || query.to ? {
      orderedAt: {
        ...(query.from ? { gte: query.from } : {}),
        ...(query.to ? { lte: query.to } : {}),
      },
    } : {}),
    ...(query.q ? {
      OR: [
        { orderNumber: { contains: query.q, mode: "insensitive" } },
        { customer: { name: { contains: query.q, mode: "insensitive" } } },
        { customer: { email: { contains: query.q, mode: "insensitive" } } },
      ],
    } : {}),
  };
  const [data, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: { customer: true, items: true },
      orderBy: { orderedAt: "desc" },
      skip: offset(query.page, query.limit),
      take: query.limit,
    }),
    prisma.order.count({ where }),
  ]);
  return { data, pagination: pagination(query.page, query.limit, total) };
}

export async function createOrder(
  ownerId: string,
  input: {
    customerId: string;
    currency?: string;
    orderedAt?: Date;
    items: Array<{ productId: string; quantity: number }>;
  }
) {
  const created = await inventoryTransaction(async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: input.customerId, ownerId },
      select: { id: true },
    });
    if (!customer) throw new ApiError(404, "not_found", "Customer was not found.");

    const productIds = input.items.map(({ productId }) => productId);
    const products = await tx.product.findMany({
      where: { ownerId, id: { in: productIds }, isActive: true },
    });
    if (products.length !== productIds.length) {
      throw new ApiError(404, "not_found", "One or more products were not found.");
    }

    const productById = new Map(products.map((product) => [product.id, product]));
    let total = new Prisma.Decimal(0);
    const items = input.items.map((item) => {
      const product = productById.get(item.productId);
      if (!product) throw new ApiError(404, "not_found", "Product was not found.");
      total = total.add(product.price.mul(item.quantity));
      return { ...item, product };
    });
    if (total.greaterThan("9999999999.99")) {
      throw new ApiError(400, "invalid_order_total", "Order total exceeds the supported amount.");
    }

    const order = await tx.order.create({
      data: {
        ownerId,
        customerId: customer.id,
        orderNumber: `ORD-${randomUUID().slice(0, 12).toUpperCase()}`,
        total,
        currency: input.currency ?? "USD",
        ...(input.orderedAt ? { orderedAt: input.orderedAt } : {}),
      },
    });

    for (const item of items) {
      const changed = await tx.product.updateMany({
        where: {
          id: item.product.id,
          ownerId,
          isActive: true,
          stock: { gte: item.quantity },
        },
        data: { stock: { decrement: item.quantity } },
      });
      if (changed.count !== 1) {
        throw new ApiError(409, "insufficient_stock", "One or more products have insufficient stock.");
      }
    }

    await tx.orderItem.createMany({
      data: items.map(({ product, quantity }) => ({
        ownerId,
        orderId: order.id,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        quantity,
        unitPrice: product.price,
      })),
    });
    return tx.order.findFirstOrThrow({
      where: { id: order.id, ownerId },
      include: { customer: true, items: true },
    });
  });
  await captureRecordRevision({
    ownerId,
    entityType: "order",
    entityId: created.id,
    action: "create",
    snapshot: orderRevisionSnapshot(created),
  }).catch(() => undefined);
  return created;
}

export async function getOrder(ownerId: string, id: string) {
  const order = await prisma.order.findFirst({
    where: { id, ownerId },
    include: { customer: true, items: true },
  });
  if (!order) throw new ApiError(404, "not_found", "Order was not found.");
  return order;
}

export async function updateOrderStatus(ownerId: string, id: string, status: OrderStatus) {
  let statusChanged = false;
  const updated = await inventoryTransaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id, ownerId },
      include: { items: true },
    });
    if (!order) throw new ApiError(404, "not_found", "Order was not found.");
    if (order.status === status) {
      return tx.order.findFirstOrThrow({
        where: { id, ownerId },
        include: { customer: true, items: true },
      });
    }
    statusChanged = true;

    const wasTerminal = terminalStatuses.includes(order.status);
    const becomesTerminal = terminalStatuses.includes(status);
    if (wasTerminal !== becomesTerminal) {
      for (const item of order.items) {
        if (becomesTerminal) {
          await tx.product.updateMany({
            where: { id: item.productId, ownerId },
            data: { stock: { increment: item.quantity } },
          });
        } else {
          const changed = await tx.product.updateMany({
            where: {
              id: item.productId,
              ownerId,
              isActive: true,
              stock: { gte: item.quantity },
            },
            data: { stock: { decrement: item.quantity } },
          });
          if (changed.count !== 1) {
            throw new ApiError(409, "insufficient_stock", "Inventory is insufficient to reopen this order.");
          }
        }
      }
    }

    await tx.order.updateMany({ where: { id, ownerId }, data: { status } });
    return tx.order.findFirstOrThrow({
      where: { id, ownerId },
      include: { customer: true, items: true },
    });
  });
  if (statusChanged) {
    await captureRecordRevision({
      ownerId,
      entityType: "order",
      entityId: updated.id,
      action: "status_update",
      snapshot: orderRevisionSnapshot(updated),
    }).catch(() => undefined);
  }
  return updated;
}

export async function deleteOrder(ownerId: string, id: string) {
  return inventoryTransaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id, ownerId },
      include: { items: true },
    });
    if (!order) throw new ApiError(404, "not_found", "Order was not found.");

    if (!terminalStatuses.includes(order.status)) {
      for (const item of order.items) {
        await tx.product.updateMany({
          where: { id: item.productId, ownerId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }
    await tx.order.deleteMany({ where: { id, ownerId } });
    return { deleted: true };
  });
}
