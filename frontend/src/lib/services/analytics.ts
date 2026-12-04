import { Prisma, type OrderStatus } from "@prisma/client";
import { ApiError } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";

const excludedSalesStatuses: OrderStatus[] = ["CANCELLED", "REFUNDED"];
const maximumRangeMs = 366 * 24 * 60 * 60 * 1000;

export async function getSalesAnalytics(
  ownerId: string,
  requested: { from?: Date; to?: Date }
) {
  const to = requested.to ?? new Date();
  const from = requested.from ?? new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000);
  if (to.getTime() - from.getTime() > maximumRangeMs) {
    throw new ApiError(400, "date_range_too_large", "Sales analytics supports ranges up to 366 days.");
  }

  const orderWhere: Prisma.OrderWhereInput = {
    ownerId,
    orderedAt: { gte: from, lte: to },
    status: { notIn: excludedSalesStatuses },
  };
  const [orders, salesByCurrency, dailySales, productCount, customerCount] = await prisma.$transaction([
    prisma.order.aggregate({
      where: orderWhere,
      _count: { _all: true },
    }),
    prisma.order.groupBy({
      by: ["currency"],
      where: orderWhere,
      _sum: { total: true },
      _count: { _all: true },
      orderBy: { currency: "asc" },
    }),
    prisma.$queryRaw<Array<{ day: Date; currency: string; sales: Prisma.Decimal; orders: number }>>(Prisma.sql`
      SELECT date_trunc('day', "orderedAt") AS day, currency,
             COALESCE(SUM(total), 0)::numeric AS sales,
             COUNT(*)::int AS orders
      FROM "Order"
      WHERE "ownerId" = ${ownerId}
        AND "orderedAt" >= ${from}
        AND "orderedAt" <= ${to}
        AND "status" NOT IN ('CANCELLED'::"OrderStatus", 'REFUNDED'::"OrderStatus")
      GROUP BY 1, currency
      ORDER BY 1, currency
    `),
    prisma.product.count({ where: { ownerId, isActive: true } }),
    prisma.customer.count({ where: { ownerId } }),
  ]);
  const orderCount = orders._count._all;

  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    totals: {
      orders: orderCount,
      activeProducts: productCount,
      customers: customerCount,
    },
    salesByCurrency: salesByCurrency.map((row) => ({
      currency: row.currency,
      sales: row._sum?.total?.toFixed(2) ?? "0.00",
      orders: typeof row._count === "object" ? row._count._all ?? 0 : 0,
      averageOrderValue: typeof row._count === "object" && row._count._all
        ? (row._sum?.total ?? new Prisma.Decimal(0)).div(row._count._all).toFixed(2)
        : "0.00",
    })),
    series: dailySales.map((row) => ({
      date: row.day.toISOString(),
      currency: row.currency,
      sales: row.sales.toFixed(2),
      orders: row.orders,
    })),
  };
}
