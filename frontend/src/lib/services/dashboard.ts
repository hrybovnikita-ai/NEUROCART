import { Prisma, type OrderStatus } from "@prisma/client";
import type { DashboardOverview, DashboardRange } from "@/lib/dashboard-types";
import { prisma } from "@/lib/prisma";

const excludedStatuses: OrderStatus[] = ["CANCELLED", "REFUNDED"];

function asNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function pctChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export async function getDashboardOverview(
  ownerId: string,
  rangeDays: DashboardRange = 7,
): Promise<DashboardOverview> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (rangeDays - 1));
  const previousStart = new Date(start);
  previousStart.setUTCDate(previousStart.getUTCDate() - rangeDays);
  const previousEnd = new Date(start);
  previousEnd.setUTCMilliseconds(previousEnd.getUTCMilliseconds() - 1);

  const orderWhere = {
    ownerId,
    status: { notIn: excludedStatuses },
    orderedAt: { gte: start },
  } as const;
  const previousWhere = {
    ownerId,
    status: { notIn: excludedStatuses },
    orderedAt: { gte: previousStart, lte: previousEnd },
  } as const;

  const [products, customers, orders, revenue, previousOrders, previousRevenue, daily, recent, top] = await prisma.$transaction([
    prisma.product.aggregate({
      where: { ownerId },
      _count: { _all: true },
      _sum: { stock: true },
    }),
    prisma.customer.count({ where: { ownerId } }),
    prisma.order.count({ where: orderWhere }),
    prisma.order.aggregate({
      where: orderWhere,
      _sum: { total: true },
    }),
    prisma.order.count({ where: previousWhere }),
    prisma.order.aggregate({
      where: previousWhere,
      _sum: { total: true },
    }),
    prisma.$queryRaw<Array<{ day: Date; orders: number; revenue: unknown }>>(Prisma.sql`
      SELECT
        date_trunc('day', "orderedAt") AS day,
        COUNT(*)::int AS orders,
        COALESCE(SUM("total"), 0) AS revenue
      FROM "Order"
      WHERE "ownerId" = ${ownerId}
        AND "orderedAt" >= ${start}
        AND "status" NOT IN ('CANCELLED'::"OrderStatus", 'REFUNDED'::"OrderStatus")
      GROUP BY 1
      ORDER BY 1
    `),
    prisma.order.findMany({
      where: { ownerId },
      orderBy: { orderedAt: "desc" },
      take: 5,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        total: true,
        currency: true,
        orderedAt: true,
        customer: { select: { name: true } },
      },
    }),
    prisma.orderItem.groupBy({
      by: ["productName"],
      where: { ownerId, order: { orderedAt: { gte: start }, status: { notIn: excludedStatuses } } },
      _sum: { quantity: true, unitPrice: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);

  const byDay = new Map(
    daily.map((row) => [
      row.day.toISOString().slice(0, 10),
      { orders: row.orders, revenue: asNumber(row.revenue) },
    ]),
  );
  const orderSeries = Array.from({ length: rangeDays }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    const point = byDay.get(key);
    const label = rangeDays === 7
      ? new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(date)
      : new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
    return { day: label, orders: point?.orders ?? 0, revenue: point?.revenue ?? 0 };
  });

  const activeCustomers = await prisma.customer.count({
    where: { ownerId, orders: { some: orderWhere } },
  });
  const aiPredictions = await prisma.product.count({
    where: { ownerId, isActive: true, stock: { gt: 0 } },
  });

  const totalRevenue = asNumber(revenue._sum.total);
  const previousRevenueTotal = asNumber(previousRevenue._sum.total);

  return {
    rangeDays,
    currency: recent[0]?.currency ?? "USD",
    totalRevenue,
    totalProducts: products._count._all,
    totalCustomers: customers,
    activeCustomers,
    totalOrders: orders,
    inventoryUnits: products._sum.stock ?? 0,
    aiPredictions,
    previousRevenue: previousRevenueTotal,
    previousOrders,
    revenueChangePct: pctChange(totalRevenue, previousRevenueTotal),
    ordersChangePct: pctChange(orders, previousOrders),
    orderSeries,
    recentOrders: recent.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customer.name,
      status: order.status,
      total: asNumber(order.total),
      currency: order.currency,
      orderedAt: order.orderedAt.toISOString(),
    })),
    topProducts: top.map((row) => ({
      name: row.productName,
      units: row._sum?.quantity ?? 0,
      revenue: asNumber(row._sum?.unitPrice) * (row._sum?.quantity ?? 0),
    })),
  };
}
