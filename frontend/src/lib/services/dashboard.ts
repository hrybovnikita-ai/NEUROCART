import { Prisma, type OrderStatus } from "@prisma/client";
import type { DashboardOverview } from "@/lib/dashboard-types";
import { prisma } from "@/lib/prisma";

const excludedStatuses: OrderStatus[] = ["CANCELLED", "REFUNDED"];

export async function getDashboardOverview(ownerId: string): Promise<DashboardOverview> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 6);

  const [products, totalCustomers, totalOrders, dailyOrders] = await prisma.$transaction([
    prisma.product.aggregate({
      where: { ownerId },
      _count: { _all: true },
      _sum: { stock: true },
    }),
    prisma.customer.count({ where: { ownerId } }),
    prisma.order.count({
      where: { ownerId, status: { notIn: excludedStatuses } },
    }),
    prisma.$queryRaw<Array<{ day: Date; orders: number }>>(Prisma.sql`
      SELECT date_trunc('day', "orderedAt") AS day, COUNT(*)::int AS orders
      FROM "Order"
      WHERE "ownerId" = ${ownerId}
        AND "orderedAt" >= ${start}
        AND "status" NOT IN ('CANCELLED'::"OrderStatus", 'REFUNDED'::"OrderStatus")
      GROUP BY 1
      ORDER BY 1
    `),
  ]);
  const ordersByDay = new Map(
    dailyOrders.map(({ day, orders }) => [
      day.toISOString().slice(0, 10),
      orders,
    ])
  );
  const orderSeries = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      day: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(date),
      orders: ordersByDay.get(key) ?? 0,
    };
  });

  return {
    totalProducts: products._count._all,
    totalCustomers,
    totalOrders,
    inventoryUnits: products._sum.stock ?? 0,
    orderSeries,
  };
}
