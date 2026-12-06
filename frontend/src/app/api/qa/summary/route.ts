import { success, withAuthenticatedUser } from "@/lib/api/http";
import { permissionsForRole, normalizeRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { listFeatureFlags } from "@/lib/services/feature-flags";
import { telemetryConfig } from "@/lib/telemetry";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async (ownerId) => {
    const user = await prisma.user.findUnique({
      where: { id: ownerId },
      select: { role: true, email: true },
    });
    const role = normalizeRole(user?.role);
    const [flags, backups, webhooks, experiments, bugs, schedules, files] = await Promise.all([
      listFeatureFlags(ownerId),
      prisma.backupRecord.count({ where: { ownerId } }),
      prisma.webhookEndpoint.count({ where: { ownerId } }),
      prisma.trainingExperiment.count({ where: { ownerId } }),
      prisma.bugReport.count({ where: { OR: [{ ownerId }, { ownerId: null }] } }),
      prisma.scheduledTask.count({ where: { ownerId } }),
      prisma.fileAsset.count({ where: { ownerId } }),
    ]);
    return success({
      role,
      permissions: permissionsForRole(role),
      flags: flags.length,
      backups,
      webhooks,
      experiments,
      bugs,
      schedules,
      files,
      tracing: telemetryConfig(),
      suites: {
        unit: "vitest",
        auth: "node:test",
        e2e: "playwright",
        a11y: "playwright + axe ruleset",
        contracts: "zod contract suite",
        mutation: "local mutant scoring",
        bugs: "automated bug reporter",
        load: "k6",
        security: "isolated scripts",
        chaos: "isolated scripts",
        visual: "playwright screenshots",
      },
    });
  });
}
