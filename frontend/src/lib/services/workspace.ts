import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { inventoryTransaction } from "@/lib/services/transaction";

export async function ensureWorkspaceDefaults(ownerId: string) {
  await prisma.$transaction([
    prisma.userProfile.upsert({
      where: { userId: ownerId },
      create: { userId: ownerId, updatedAt: new Date() },
      update: {},
    }),
    prisma.userSettings.upsert({
      where: { userId: ownerId },
      create: { userId: ownerId, updatedAt: new Date() },
      update: {},
    }),
  ]);

  const existingWelcome = await prisma.notification.count({
    where: { ownerId, kind: "welcome" },
  });
  if (existingWelcome === 0) {
    await prisma.notification.create({
      data: {
        ownerId,
        kind: "welcome",
        title: "Welcome to NEUROCART",
        body: "Your catalog, sales data, and local AI workspaces are ready to explore.",
        href: "/dashboard",
      },
    });
  }
}

export async function getProfile(ownerId: string) {
  await ensureWorkspaceDefaults(ownerId);
  const user = await prisma.user.findUnique({
    where: { id: ownerId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      emailVerified: true,
      createdAt: true,
      profile: true,
    },
  });
  if (!user) throw new ApiError(404, "not_found", "Profile was not found.");
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
    bio: user.profile?.bio ?? null,
    company: user.profile?.company ?? null,
    timezone: user.profile?.timezone ?? "UTC",
    locale: user.profile?.locale ?? "en-US",
  };
}

export async function updateProfile(
  ownerId: string,
  input: {
    name?: string;
    image?: string | null;
    bio?: string | null;
    company?: string | null;
    timezone?: string;
    locale?: string;
  },
) {
  await ensureWorkspaceDefaults(ownerId);
  await inventoryTransaction(async (tx) => {
    if (input.name !== undefined || input.image !== undefined) {
      await tx.user.update({
        where: { id: ownerId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.image !== undefined ? { image: input.image } : {}),
        },
      });
    }
    await tx.userProfile.update({
      where: { userId: ownerId },
      data: {
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.company !== undefined ? { company: input.company } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.locale !== undefined ? { locale: input.locale } : {}),
      },
    });
  });
  return getProfile(ownerId);
}

export async function getSettings(ownerId: string) {
  await ensureWorkspaceDefaults(ownerId);
  const settings = await prisma.userSettings.findUniqueOrThrow({ where: { userId: ownerId } });
  return {
    emailNotifications: settings.emailNotifications,
    lowStockThreshold: settings.lowStockThreshold,
    preferredCurrency: settings.preferredCurrency,
    dashboardRangeDays: settings.dashboardRangeDays,
  };
}

export async function updateSettings(
  ownerId: string,
  input: Partial<{
    emailNotifications: boolean;
    lowStockThreshold: number;
    preferredCurrency: string;
    dashboardRangeDays: number;
  }>,
) {
  await ensureWorkspaceDefaults(ownerId);
  const settings = await prisma.userSettings.update({
    where: { userId: ownerId },
    data: input,
  });
  return {
    emailNotifications: settings.emailNotifications,
    lowStockThreshold: settings.lowStockThreshold,
    preferredCurrency: settings.preferredCurrency,
    dashboardRangeDays: settings.dashboardRangeDays,
  };
}

export async function listNotifications(ownerId: string, options: { page: number; limit: number; unreadOnly?: boolean }) {
  await ensureWorkspaceDefaults(ownerId);
  const where = {
    ownerId,
    ...(options.unreadOnly ? { readAt: null } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (options.page - 1) * options.limit,
      take: options.limit,
    }),
  ]);
  return {
    page: options.page,
    limit: options.limit,
    total,
    unread: await prisma.notification.count({ where: { ownerId, readAt: null } }),
    items: items.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      kind: item.kind,
      href: item.href,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}

export async function markNotificationRead(ownerId: string, id: string) {
  const existing = await prisma.notification.findFirst({ where: { id, ownerId } });
  if (!existing) throw new ApiError(404, "not_found", "Notification was not found.");
  const updated = await prisma.notification.update({
    where: { id },
    data: { readAt: existing.readAt ?? new Date() },
  });
  return {
    id: updated.id,
    readAt: updated.readAt?.toISOString() ?? null,
  };
}

export async function markAllNotificationsRead(ownerId: string) {
  await prisma.notification.updateMany({
    where: { ownerId, readAt: null },
    data: { readAt: new Date() },
  });
  return { ok: true };
}

export async function getInventory(ownerId: string) {
  await ensureWorkspaceDefaults(ownerId);
  const settings = await prisma.userSettings.findUniqueOrThrow({ where: { userId: ownerId } });
  const products = await prisma.product.findMany({
    where: { ownerId },
    orderBy: [{ stock: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      sku: true,
      category: true,
      stock: true,
      isActive: true,
      price: true,
      updatedAt: true,
    },
  });
  const threshold = settings.lowStockThreshold;
  const items = products.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    category: product.category,
    stock: product.stock,
    isActive: product.isActive,
    price: product.price.toFixed(2),
    lowStock: product.stock <= threshold,
    updatedAt: product.updatedAt.toISOString(),
  }));
  return {
    threshold,
    summary: {
      products: items.length,
      units: items.reduce((sum, item) => sum + item.stock, 0),
      lowStock: items.filter((item) => item.lowStock).length,
      inactive: items.filter((item) => !item.isActive).length,
    },
    items,
  };
}

export async function recordAiPrediction(
  ownerId: string,
  payload: {
    kind: string;
    model?: string;
    input?: Prisma.InputJsonValue;
    output: Prisma.InputJsonValue;
    confidence?: number | null;
    latencyMs?: number | null;
    metrics?: Prisma.InputJsonValue;
  },
) {
  return prisma.aiPrediction.create({
    data: {
      ownerId,
      kind: payload.kind,
      model: payload.model,
      input: payload.input ?? Prisma.JsonNull,
      output: payload.output,
      confidence: payload.confidence ?? null,
      latencyMs: payload.latencyMs ?? null,
      metrics: payload.metrics ?? Prisma.JsonNull,
    },
    select: { id: true, createdAt: true },
  });
}

export async function listAiPredictions(
  ownerId: string,
  options: { page: number; limit: number; kind?: string },
) {
  const where = {
    ownerId,
    ...(options.kind ? { kind: options.kind } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.aiPrediction.count({ where }),
    prisma.aiPrediction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (options.page - 1) * options.limit,
      take: options.limit,
      select: {
        id: true,
        kind: true,
        model: true,
        input: true,
        output: true,
        createdAt: true,
      },
    }),
  ]);
  return {
    page: options.page,
    limit: options.limit,
    total,
    items: items.map((item) => ({
      id: item.id,
      kind: item.kind,
      model: item.model,
      input: item.input,
      output: item.output,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}
