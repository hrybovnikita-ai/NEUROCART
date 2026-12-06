import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  product: { aggregate: vi.fn(), count: vi.fn() },
  customer: { count: vi.fn() },
  order: { count: vi.fn(), aggregate: vi.fn(), findMany: vi.fn() },
  orderItem: { groupBy: vi.fn() },
  $transaction: vi.fn(),
  $queryRaw: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { getDashboardOverview } from "@/lib/services/dashboard";

describe("getDashboardOverview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation((queries: unknown[]) => Promise.all(queries));
    prismaMock.product.aggregate.mockResolvedValue({ _count: { _all: 3 }, _sum: { stock: 42 } });
    prismaMock.product.count.mockResolvedValue(2);
    prismaMock.customer.count.mockResolvedValue(5);
    prismaMock.order.count.mockResolvedValue(7);
    prismaMock.order.aggregate.mockResolvedValue({ _sum: { total: 19.5 } });
    prismaMock.order.findMany.mockResolvedValue([]);
    prismaMock.orderItem.groupBy.mockResolvedValue([]);
    prismaMock.$queryRaw.mockResolvedValue([]);
  });

  it("returns live totals and a seven day revenue series", async () => {
    const overview = await getDashboardOverview("owner-a");

    expect(overview.totalProducts).toBe(3);
    expect(overview.totalCustomers).toBe(5);
    expect(overview.totalOrders).toBe(7);
    expect(overview.inventoryUnits).toBe(42);
    expect(overview.totalRevenue).toBe(19.5);
    expect(overview.aiPredictions).toBe(2);
    expect(overview.previousOrders).toBe(7);
    expect(overview.previousRevenue).toBe(19.5);
    expect(overview.revenueChangePct).toBe(0);
    expect(overview.ordersChangePct).toBe(0);
    expect(overview.orderSeries).toHaveLength(7);
    expect(overview.recentOrders).toEqual([]);
    expect(overview.topProducts).toEqual([]);
  });

  it("builds a 30 day series when requested", async () => {
    const overview = await getDashboardOverview("owner-a", 30);
    expect(overview.rangeDays).toBe(30);
    expect(overview.orderSeries).toHaveLength(30);
  });
});
