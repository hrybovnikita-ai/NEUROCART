import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  $transaction: vi.fn(),
  userProfile: { upsert: vi.fn(), update: vi.fn() },
  userSettings: { upsert: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
  notification: { count: vi.fn(), create: vi.fn(), upsert: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  user: { findUnique: vi.fn(), update: vi.fn() },
  product: { findMany: vi.fn() },
  aiPrediction: { create: vi.fn(), count: vi.fn(), findMany: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/services/transaction", () => ({
  inventoryTransaction: async (work: (tx: typeof prismaMock) => Promise<unknown>) => work(prismaMock),
}));

import { Prisma } from "@prisma/client";
import {
  ensureWorkspaceDefaults,
  getInventory,
  getProfile,
  getSettings,
  listAiPredictions,
  listNotifications,
} from "@/lib/services/workspace";

describe("workspace services", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (queries: unknown) => {
      if (Array.isArray(queries)) return Promise.all(queries);
      if (typeof queries === "function") return queries(prismaMock);
      return queries;
    });
    prismaMock.userProfile.upsert.mockResolvedValue({});
    prismaMock.userSettings.upsert.mockResolvedValue({});
    prismaMock.notification.count.mockResolvedValue(0);
    prismaMock.notification.create.mockResolvedValue({});
    prismaMock.user.findUnique.mockResolvedValue({
      id: "owner-a",
      name: "Ada",
      email: "ada@example.com",
      image: null,
      emailVerified: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      profile: { bio: null, company: "NEUROCART", timezone: "UTC", locale: "en-US" },
    });
    prismaMock.userSettings.findUniqueOrThrow.mockResolvedValue({
      emailNotifications: true,
      lowStockThreshold: 5,
      preferredCurrency: "USD",
      dashboardRangeDays: 7,
      themePreset: "neurocart-dark",
      themeMode: "dark",
      accentColor: "purple",
      glassLevel: "balanced",
      sidebarMode: "expanded",
      uiDensity: "comfortable",
      reduceMotion: false,
      preferredFramework: "pytorch",
      aiConfidenceFloor: 0.5,
      autoQueueTraining: false,
      loginAlerts: true,
      retainAiHistory: true,
      shareUsageAnalytics: false,
      dashboardWidgets: "kpis,chart,orders,products,insights,health,actions",
    });
    prismaMock.notification.upsert.mockResolvedValue({});
    prismaMock.product.findMany.mockResolvedValue([
      {
        id: "p1",
        name: "Widget",
        sku: "W-1",
        category: "General",
        stock: 2,
        isActive: true,
        price: { toFixed: () => "9.99" },
        updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      },
    ]);
    prismaMock.notification.findMany.mockResolvedValue([]);
    prismaMock.aiPrediction.count.mockResolvedValue(1);
    prismaMock.aiPrediction.findMany.mockResolvedValue([
      {
        id: "pred-1",
        kind: "recommendations",
        model: "local-ai-engine",
        input: {},
        output: [{ id: "p1", score: 88 }],
        createdAt: new Date("2026-01-03T00:00:00.000Z"),
      },
    ]);
  });

  it("returns an owner profile with workspace defaults", async () => {
    const profile = await getProfile("owner-a");
    expect(profile.email).toBe("ada@example.com");
    expect(profile.company).toBe("NEUROCART");
    expect(prismaMock.userProfile.upsert).toHaveBeenCalled();
  });

  it("tolerates concurrent bootstrap unique conflicts (P2002)", async () => {
    prismaMock.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["userId"] },
      }),
    );
    await expect(ensureWorkspaceDefaults("owner-a")).resolves.toBeUndefined();
    expect(prismaMock.notification.upsert).toHaveBeenCalled();
  });

  it("summarizes inventory using the low-stock threshold", async () => {
    const inventory = await getInventory("owner-a");
    expect(inventory.summary.lowStock).toBe(1);
    expect(inventory.items[0]?.lowStock).toBe(true);
  });

  it("lists settings and prediction history", async () => {
    await expect(getSettings("owner-a")).resolves.toMatchObject({ preferredCurrency: "USD" });
    const predictions = await listAiPredictions("owner-a", { page: 1, limit: 20 });
    expect(predictions.total).toBe(1);
    expect(predictions.items[0]?.kind).toBe("recommendations");
  });

  it("lists notifications for the owner", async () => {
    const notifications = await listNotifications("owner-a", { page: 1, limit: 10 });
    expect(notifications.page).toBe(1);
    expect(notifications.items).toEqual([]);
  });
});
