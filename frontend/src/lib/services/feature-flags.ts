import { ApiError } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { createHash } from "node:crypto";

const DEFAULT_FLAGS = [
  { key: "command_center", description: "Ctrl+K command palette", enabled: true },
  { key: "advanced_dashboard", description: "Animated dashboard widgets", enabled: true },
  { key: "team_workspace", description: "Team invites and members", enabled: true },
  { key: "automl_studio", description: "AutoML model search", enabled: true },
  { key: "fraud_detection", description: "AI fraud scoring", enabled: true },
  { key: "sentiment_analysis", description: "AI sentiment scoring", enabled: true },
  { key: "pwa_install", description: "Progressive web app install", enabled: true },
  { key: "onboarding_tour", description: "Interactive onboarding tour", enabled: true },
] as const;

export async function ensureDefaultFlags(ownerId: string) {
  await prisma.$transaction(
    DEFAULT_FLAGS.map((flag) =>
      prisma.featureFlag.upsert({
        where: { ownerId_key: { ownerId, key: flag.key } },
        create: { ownerId, key: flag.key, description: flag.description, enabled: flag.enabled, updatedAt: new Date() },
        update: {},
      }),
    ),
  );
}

export async function listFeatureFlags(ownerId: string) {
  await ensureDefaultFlags(ownerId);
  const rows = await prisma.featureFlag.findMany({ where: { ownerId }, orderBy: { key: "asc" } });
  return rows.map((row) => ({
    id: row.id,
    key: row.key,
    enabled: row.enabled,
    description: row.description,
    rolloutPct: row.rolloutPct,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function updateFeatureFlag(
  ownerId: string,
  key: string,
  input: { enabled?: boolean; rolloutPct?: number; description?: string | null },
) {
  await ensureDefaultFlags(ownerId);
  try {
    const row = await prisma.featureFlag.update({
      where: { ownerId_key: { ownerId, key } },
      data: {
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(input.rolloutPct !== undefined ? { rolloutPct: input.rolloutPct } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
    return {
      id: row.id,
      key: row.key,
      enabled: row.enabled,
      description: row.description,
      rolloutPct: row.rolloutPct,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch {
    throw new ApiError(404, "not_found", "Feature flag was not found.");
  }
}

export async function evaluateFlag(ownerId: string, key: string, subjectId = ownerId) {
  await ensureDefaultFlags(ownerId);
  const flag = await prisma.featureFlag.findUnique({ where: { ownerId_key: { ownerId, key } } });
  if (!flag || !flag.enabled) return { key, enabled: false, reason: "disabled" as const };
  if (flag.rolloutPct >= 100) return { key, enabled: true, reason: "full" as const };
  const bucket = Number.parseInt(createHash("sha256").update(`${key}:${subjectId}`).digest("hex").slice(0, 8), 16) % 100;
  return { key, enabled: bucket < flag.rolloutPct, reason: "rollout" as const, bucket };
}
