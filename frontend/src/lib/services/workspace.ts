import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { ApiError } from "@/lib/api/http";
import { describeDatabaseTarget, resolvePoolSize } from "@/lib/database";
import { prisma } from "@/lib/prisma";
import { inventoryTransaction } from "@/lib/services/transaction";

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** Idempotent bootstrap — safe under parallel /api/profile + /api/settings calls. */
export async function ensureWorkspaceDefaults(ownerId: string) {
  try {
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
  } catch (error) {
    // Concurrent first-time bootstraps can race on the PK create path.
    if (!isUniqueConflict(error)) throw error;
  }

  const welcomeId = `welcome-${createHash("sha256").update(ownerId).digest("hex").slice(0, 24)}`;
  try {
    await prisma.notification.upsert({
      where: { id: welcomeId },
      update: {},
      create: {
        id: welcomeId,
        ownerId,
        kind: "welcome",
        title: "Welcome to NEUROCART",
        body: "Your catalog, sales data, and local AI workspaces are ready to explore.",
        href: "/dashboard",
      },
    });
  } catch (error) {
    if (!isUniqueConflict(error)) throw error;
  }
}

function serializeSettings(settings: {
  emailNotifications: boolean;
  lowStockThreshold: number;
  preferredCurrency: string;
  dashboardRangeDays: number;
  themePreset: string;
  themeMode: string;
  accentColor: string;
  glassLevel: string;
  sidebarMode: string;
  uiDensity: string;
  reduceMotion: boolean;
  preferredFramework: string;
  aiConfidenceFloor: number;
  autoQueueTraining: boolean;
  loginAlerts: boolean;
  retainAiHistory: boolean;
  shareUsageAnalytics: boolean;
  dashboardWidgets: string;
}) {
  return {
    emailNotifications: settings.emailNotifications,
    lowStockThreshold: settings.lowStockThreshold,
    preferredCurrency: settings.preferredCurrency,
    dashboardRangeDays: settings.dashboardRangeDays as 7 | 30 | 90,
    themePreset: settings.themePreset,
    themeMode: settings.themeMode,
    accentColor: settings.accentColor,
    glassLevel: settings.glassLevel,
    sidebarMode: settings.sidebarMode,
    uiDensity: settings.uiDensity,
    reduceMotion: settings.reduceMotion,
    preferredFramework: settings.preferredFramework,
    aiConfidenceFloor: settings.aiConfidenceFloor,
    autoQueueTraining: settings.autoQueueTraining,
    loginAlerts: settings.loginAlerts,
    retainAiHistory: settings.retainAiHistory,
    shareUsageAnalytics: settings.shareUsageAnalytics,
    dashboardWidgets: settings.dashboardWidgets,
  };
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
  return serializeSettings(settings);
}

export async function updateSettings(
  ownerId: string,
  input: Partial<{
    emailNotifications: boolean;
    lowStockThreshold: number;
    preferredCurrency: string;
    dashboardRangeDays: number;
    themePreset: string;
    themeMode: string;
    accentColor: string;
    glassLevel: string;
    sidebarMode: string;
    uiDensity: string;
    reduceMotion: boolean;
    preferredFramework: string;
    aiConfidenceFloor: number;
    autoQueueTraining: boolean;
    loginAlerts: boolean;
    retainAiHistory: boolean;
    shareUsageAnalytics: boolean;
    dashboardWidgets: string;
  }>,
) {
  await ensureWorkspaceDefaults(ownerId);
  const settings = await prisma.userSettings.update({
    where: { userId: ownerId },
    data: input,
  });
  return serializeSettings(settings);
}

export async function getSettingsBundle(ownerId: string) {
  const [profile, settings, inventory] = await Promise.all([
    getProfile(ownerId),
    getSettings(ownerId),
    getInventory(ownerId),
  ]);
  const db = describeDatabaseTarget();
  return {
    profile,
    settings,
    inventory: { threshold: inventory.threshold, summary: inventory.summary },
    database: {
      target: db.target,
      // hostname only — never include credentials from DATABASE_URL
      host: db.host,
      pooled: db.pooled,
      poolSize: resolvePoolSize(),
    },
  };
}

export async function listAccountSessions(ownerId: string, currentToken?: string | null) {
  const rows = await prisma.session.findMany({
    where: { userId: ownerId, expiresAt: { gt: new Date() } },
    orderBy: { updatedAt: "desc" },
    take: 40,
    select: {
      id: true,
      token: true,
      createdAt: true,
      updatedAt: true,
      expiresAt: true,
      ipAddress: true,
      userAgent: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    current: Boolean(currentToken && row.token === currentToken),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    tokenHint: `${row.token.slice(0, 4)}…${row.token.slice(-4)}`,
  }));
}

export async function revokeAccountSession(ownerId: string, sessionId: string) {
  const existing = await prisma.session.findFirst({ where: { id: sessionId, userId: ownerId } });
  if (!existing) throw new ApiError(404, "not_found", "Session was not found.");
  await prisma.session.delete({ where: { id: sessionId } });
  return { revoked: true, id: sessionId };
}

export async function revokeOtherAccountSessions(ownerId: string, currentToken: string) {
  const result = await prisma.session.deleteMany({
    where: { userId: ownerId, NOT: { token: currentToken } },
  });
  return { revoked: result.count };
}

export async function clearAiHistory(ownerId: string) {
  const [predictions, executions] = await prisma.$transaction([
    prisma.aiPrediction.deleteMany({ where: { ownerId } }),
    prisma.aiExecutionHistory.deleteMany({ where: { ownerId } }),
  ]);
  return { predictions: predictions.count, executions: executions.count };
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
