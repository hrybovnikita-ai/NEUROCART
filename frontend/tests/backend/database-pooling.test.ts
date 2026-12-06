import { describe, expect, it } from "vitest";
import {
  buildPgPoolConfig,
  describeDatabaseTarget,
  resolveMigrateDatabaseUrl,
  resolvePoolSize,
} from "../../src/lib/database";
import { isWorkspacePage, workspacePages } from "../../src/lib/workspace-pages";

describe("database pooling helpers", () => {
  it("detects local, cloud, neon and pooled hosts", () => {
    expect(describeDatabaseTarget("postgresql://u:p@localhost:5434/neurocart").target).toBe("local");
    expect(describeDatabaseTarget("postgres://u:p@db.prisma.io:5432/postgres?sslmode=require").target).toBe("cloud");
    expect(
      describeDatabaseTarget("postgresql://u:p@ep-demo-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require"),
    ).toMatchObject({ target: "neon", pooled: true });
    expect(
      describeDatabaseTarget("postgresql://u:p@ep-demo.eu-central-1.aws.neon.tech/neondb?pgbouncer=true"),
    ).toMatchObject({ pooled: true });
  });

  it("caps managed pool sizes and prefers direct migrate URLs", () => {
    expect(resolvePoolSize({ DATABASE_URL: "postgresql://u:p@db.prisma.io/db", DATABASE_POOL_SIZE: "99" })).toBe(12);
    expect(resolvePoolSize({ DATABASE_URL: "postgresql://u:p@localhost/db", DATABASE_POOL_SIZE: "99" })).toBe(24);

    const migrate = resolveMigrateDatabaseUrl({
      DATABASE_URL: "postgresql://u:p@ep-demo-pooler.neon.tech/db?sslmode=require",
      DIRECT_DATABASE_URL: "postgresql://u:p@ep-demo.neon.tech/db?sslmode=require",
      CLOUD_DATABASE_URL: "postgres://u:p@db.prisma.io/postgres?sslmode=require",
    });
    expect(migrate).toContain("ep-demo.neon.tech");
    expect(migrate).not.toContain("-pooler.");
  });

  it("builds ssl-aware pool config for managed hosts", () => {
    const config = buildPgPoolConfig("postgres://u:p@db.prisma.io:5432/postgres?sslmode=require", {
      DATABASE_POOL_SIZE: "4",
      NODE_ENV: "production",
    });
    expect(config.max).toBe(4);
    expect(config.ssl).toEqual({ rejectUnauthorized: true });
    expect(config.application_name).toBe("neurocart-api");
  });
});

describe("workspace page registry", () => {
  it("includes the five studio modules for shareable deep links", () => {
    for (const page of [
      "AI Model Studio",
      "AI Dynamic Pricing",
      "Smart Inventory Management",
      "AI Data Studio",
      "Developer Control Center",
    ]) {
      expect(isWorkspacePage(page)).toBe(true);
      expect(workspacePages).toContain(page);
    }
    expect(isWorkspacePage("Not A Page")).toBe(false);
  });
});
