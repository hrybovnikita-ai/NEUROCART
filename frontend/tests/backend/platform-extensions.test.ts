import { describe, expect, it } from "vitest";
import { cacheGetOrSet, cacheInvalidateTags, cacheStats, cacheDelete } from "@/lib/cache";
import { buildSimplePdf } from "@/lib/pdf";
import { buildSimpleXlsx } from "@/lib/excel";
import { WEBHOOK_EVENTS } from "@/lib/services/webhooks";

describe("platform extensions utilities", () => {
  it("supports stampede-safe cache getOrSet and tag invalidation", async () => {
    cacheDelete("plat:ext");
    let loads = 0;
    const loader = async () => {
      loads += 1;
      return { ok: true, loads };
    };
    const [a, b] = await Promise.all([
      cacheGetOrSet("plat:ext:key", 10_000, loader, ["plat", "ext"]),
      cacheGetOrSet("plat:ext:key", 10_000, loader, ["plat", "ext"]),
    ]);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(loads).toBe(1);
    await cacheInvalidateTags(["ext"]);
    const stats = cacheStats();
    expect(stats.backend === "memory" || stats.backend === "redis").toBe(true);
  });

  it("builds PDF and XLSX payloads without paid APIs", () => {
    const pdf = buildSimplePdf({ title: "NEUROCART", lines: ["row-one", "row-two"] });
    expect(pdf.byteLength).toBeGreaterThan(100);
    expect(Buffer.from(pdf).toString("utf8").startsWith("%PDF")).toBe(true);

    const xlsx = buildSimpleXlsx("sales", [
      ["day", "orders"],
      ["2026-12-05", 3],
    ]);
    expect(xlsx.byteLength).toBeGreaterThan(100);
    expect(xlsx.subarray(0, 2).toString("utf8")).toBe("PK");
  });

  it("exposes supported webhook events", () => {
    expect(WEBHOOK_EVENTS).toContain("product.created");
    expect(WEBHOOK_EVENTS).toContain("backup.completed");
  });
});
