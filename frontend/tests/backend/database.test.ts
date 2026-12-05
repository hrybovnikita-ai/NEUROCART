import { describe, expect, it } from "vitest";
import { describeDatabaseTarget, resolvePoolSize } from "@/lib/database";

describe("database target detection", () => {
  it("recognizes local Docker PostgreSQL", () => {
    expect(describeDatabaseTarget("postgresql://neurocart:dev@localhost:5434/neurocart").target).toBe("local");
    expect(describeDatabaseTarget("postgresql://neurocart:dev@127.0.0.1:5434/neurocart").target).toBe("local");
  });

  it("recognizes Prisma Postgres cloud hosts", () => {
    expect(describeDatabaseTarget("postgres://user:pass@db.prisma.io:5432/postgres?sslmode=require").target).toBe("cloud");
  });

  it("recognizes Neon PostgreSQL hosts for optional test branches", () => {
    expect(
      describeDatabaseTarget(
        "postgresql://user:pass@ep-cool-name.eu-central-1.aws.neon.tech/neurocart?sslmode=require",
      ).target,
    ).toBe("neon");
  });

  it("caps pool size to a safe maximum", () => {
    const base = { NODE_ENV: "test" } as NodeJS.ProcessEnv;
    expect(resolvePoolSize({ ...base, DATABASE_POOL_SIZE: "4" })).toBe(4);
    expect(resolvePoolSize({ ...base, DATABASE_POOL_SIZE: "99" })).toBe(24);
    expect(resolvePoolSize(base)).toBe(12);

    const cloud = {
      ...base,
      DATABASE_URL: "postgresql://user:pass@db.prisma.io:5432/postgres?sslmode=require",
    } as NodeJS.ProcessEnv;
    expect(resolvePoolSize(cloud)).toBe(8);
    expect(resolvePoolSize({ ...cloud, DATABASE_POOL_SIZE: "99" })).toBe(12);

    const neon = {
      ...base,
      DATABASE_URL:
        "postgresql://user:pass@ep-cool-name.eu-central-1.aws.neon.tech/neurocart?sslmode=require",
    } as NodeJS.ProcessEnv;
    expect(resolvePoolSize(neon)).toBe(8);
  });
});