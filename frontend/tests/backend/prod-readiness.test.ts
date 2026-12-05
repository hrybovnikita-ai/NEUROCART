import { describe, expect, it } from "vitest";
import { analyzeCsvAggregates, evaluateDuckDb } from "@/lib/duckdb-analytics";
import { bullmqStatus } from "@/lib/queue";
import { telemetryConfig } from "@/lib/telemetry";
import { WEBHOOK_EVENTS } from "@/lib/services/webhooks";
import { getRedisUrl } from "@/lib/redis";

describe("production readiness utilities", () => {
  it("exposes DuckDB evaluation and JS CSV aggregates", () => {
    const duck = evaluateDuckDb();
    expect(duck.package).toBe("duckdb");
    const summary = analyzeCsvAggregates("category,price\nA,10\nA,12\nB,5\n", "category");
    expect(summary.rows).toBe(3);
    expect(summary.groups[0]?.key).toBe("A");
    expect(summary.groups[0]?.count).toBe(2);
  });

  it("reports BullMQ and telemetry configuration safely", () => {
    const queue = bullmqStatus();
    expect(queue.queue).toBe("neurocart-jobs");
    expect(typeof queue.configured).toBe("boolean");
    const telemetry = telemetryConfig();
    expect(telemetry.serviceName).toContain("neurocart");
  });

  it("keeps webhook event catalog for retries", () => {
    expect(WEBHOOK_EVENTS).toContain("order.created");
    expect(WEBHOOK_EVENTS).toContain("backup.completed");
  });

  it("reads redis url helper without throwing", () => {
    expect(() => getRedisUrl()).not.toThrow();
  });
});
