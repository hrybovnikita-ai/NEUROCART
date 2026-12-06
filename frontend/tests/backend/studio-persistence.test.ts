import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const studioService = readFileSync(resolve("src/lib/services/studio.ts"), "utf8");
const studioHub = readFileSync(resolve("src/components/dashboard/StudioHub.tsx"), "utf8");

describe("studio module persistence contracts", () => {
  it("persists data/models/pricing/inventory through Prisma owner-scoped tables", () => {
    expect(studioService).toContain('source: "ai-data-studio"');
    expect(studioService).toContain("prisma.dataset.create");
    expect(studioService).toContain('modelKey: "supervised"');
    expect(studioService).toContain("prisma.trainingExperiment.findMany");
    expect(studioService).toContain('kind: "dynamic-pricing"');
    expect(studioService).toContain("prisma.aiPrediction.create");
    expect(studioService).toContain("prisma.notification.upsert");
    expect(studioService).toContain("prisma.auditLog.findMany");
    expect(studioService).not.toMatch(/localStorage|sessionStorage|indexedDB/);
  });

  it("loads studio UI from authenticated API routes instead of local browser storage", () => {
    expect(studioHub).toContain('fetch("/api/studio/data"');
    expect(studioHub).toContain('fetch("/api/studio/models"');
    expect(studioHub).toContain('fetch("/api/studio/pricing"');
    expect(studioHub).toContain('fetch("/api/studio/inventory"');
    expect(studioHub).toContain('fetch("/api/studio/control"');
    expect(studioHub).not.toMatch(/localStorage|sessionStorage|indexedDB/);
  });
});
