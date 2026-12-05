import { describe, expect, it } from "vitest";
import { isAdminAccount, parseAdminEmails } from "@/lib/admin";
import { cacheDelete, cacheGet, cacheSet, cacheStats } from "@/lib/cache";
import { cosineSimilarity, embedText } from "@/lib/embeddings";
import { evaluateDuckDb, summarizeCsvText } from "@/lib/duckdb-analytics";
import { getSqliteLabStatus, recordSqliteExperiment } from "@/lib/sqlite-lab";

describe("database platform utilities", () => {
  it("gates admin access by role or ADMIN_EMAILS", () => {
    expect(isAdminAccount({ role: "ADMIN", email: "a@example.com" })).toBe(true);
    expect(isAdminAccount({ role: "USER", email: "ops@neurocart.local" }, {
      ADMIN_EMAILS: "ops@neurocart.local",
    })).toBe(true);
    expect(isAdminAccount({ role: "USER", email: "user@example.com" }, {
      ADMIN_EMAILS: "ops@neurocart.local",
    })).toBe(false);
    expect(parseAdminEmails({ ADMIN_EMAILS: "A@X.com, b@y.com" }).has("a@x.com")).toBe(true);
  });

  it("builds deterministic local embeddings and ranks similar text", () => {
    const jacket = embedText("lime racing jacket apparel");
    const similar = embedText("racing jacket lime");
    const unrelated = embedText("database migration postgres");
    expect(jacket).toHaveLength(32);
    expect(cosineSimilarity(jacket, similar)).toBeGreaterThan(cosineSimilarity(jacket, unrelated));
  });

  it("tracks memory cache stats and supports delete-by-prefix", () => {
    cacheDelete("dbplat");
    cacheSet("dbplat:a", { ok: true }, 20_000);
    expect(cacheGet<{ ok: boolean }>("dbplat:a")?.ok).toBe(true);
    const stats = cacheStats();
    expect(stats.size).toBeGreaterThanOrEqual(1);
    expect(["memory", "redis"]).toContain(stats.backend);
    cacheDelete("dbplat");
    expect(cacheGet("dbplat:a")).toBeUndefined();
  });

  it("summarizes CSV and evaluates DuckDB without requiring install", () => {
    const summary = summarizeCsvText("name,sku,price\nAlpha,A1,10\nBeta,B1,12\n");
    expect(summary.rows).toBe(2);
    expect(summary.columns).toBe(3);
    const duck = evaluateDuckDb();
    expect(duck.package).toBe("duckdb");
    expect(duck.installed).toBe(false);
    expect(duck.useCases.length).toBeGreaterThan(0);
  });

  it("uses SQLite lab when node:sqlite is available", () => {
    const status = getSqliteLabStatus();
    if (!status.available) {
      expect(status.engine).toBe("unavailable");
      return;
    }
    const recorded = recordSqliteExperiment("unit-test", { ok: true });
    expect(recorded.ok).toBe(true);
  });
});
