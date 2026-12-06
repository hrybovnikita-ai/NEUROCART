export type DashboardRange = 7 | 30 | 90;

export type DashboardOverview = {
  rangeDays: DashboardRange;
  currency: string;
  totalRevenue: number;
  totalProducts: number;
  totalOrders: number;
  totalCustomers: number;
  activeCustomers: number;
  inventoryUnits: number;
  aiPredictions: number;
  previousRevenue: number;
  previousOrders: number;
  revenueChangePct: number;
  ordersChangePct: number;
  orderSeries: Array<{ day: string; orders: number; revenue: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    status: string;
    total: number;
    currency: string;
    orderedAt: string;
  }>;
  topProducts: Array<{ name: string; units: number; revenue: number }>;
};

export type { SystemHealth } from "@/lib/system-health-schema";
