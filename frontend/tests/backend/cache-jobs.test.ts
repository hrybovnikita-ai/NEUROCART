import { describe, expect, it } from "vitest";
import { cacheDelete, cacheGet, cacheSet, cacheStats, cacheGetOrSet, cacheInvalidateTags } from "@/lib/cache";
import { apiMonitorSummary, recordApiCall } from "@/lib/api-monitor";

describe("cache and API monitor", () => {
  it("does not repopulate a cache with a load started before invalidation", async () => {
    // Generation stamp is process-local; force memory backend so Redis I/O cannot
    // restart the load after invalidation and mask the race under test.
    const previousRedis = process.env.REDIS_URL;
    const previousValkey = process.env.VALKEY_URL;
    process.env.REDIS_URL = "";
    process.env.VALKEY_URL = "";
    globalThis.__neurocartRedis = null;
    globalThis.__neurocartRedisStatus = "disabled";
    try {
      let resolve!: (value: number) => void;
      const pending = cacheGetOrSet("race", 1000, () => new Promise<number>((done) => { resolve = done; }), ["account"]);
      await new Promise((done) => setTimeout(done, 0));
      await cacheInvalidateTags(["account"]);
      resolve(1);
      await pending;
      expect(cacheGet("race")).toBeUndefined();
    } finally {
      process.env.REDIS_URL = previousRedis;
      process.env.VALKEY_URL = previousValkey;
    }
  });
  it("stores and expires cache entries by key", () => {
    cacheDelete("unit-test");
    cacheSet("unit-test:a", { ok: true }, 20_000);
    expect(cacheGet<{ ok: boolean }>("unit-test:a")?.ok).toBe(true);
    expect(cacheStats().size).toBeGreaterThanOrEqual(1);
    cacheDelete("unit-test");
    expect(cacheGet("unit-test:a")).toBeUndefined();
  });

  it("records API monitoring totals", () => {
    recordApiCall({ path: "/api/unit-test", method: "GET", status: 200, durationMs: 12 });
    recordApiCall({ path: "/api/unit-test", method: "GET", status: 500, durationMs: 30 });
    const summary = apiMonitorSummary();
    expect(summary.requestsTotal).toBeGreaterThanOrEqual(2);
    expect(summary.errorsTotal).toBeGreaterThanOrEqual(1);
    expect(summary.routes.some((route) => route.route.includes("/api/unit-test"))).toBe(true);
  });
});
