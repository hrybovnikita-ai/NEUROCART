export type DashboardOverview = {
  totalProducts: number;
  totalCustomers: number;
  totalOrders: number;
  inventoryUnits: number;
  orderSeries: Array<{ day: string; orders: number }>;
};

export type SystemHealth = {
  status: "ok" | "degraded";
  database: "online" | "offline";
  aiEngine: "online" | "offline";
  models: {
    recommendations: "ready" | "unavailable";
    visualSearch: "ready" | "weights-download-on-first-use";
  } | null;
  checkedAt: string;
};
