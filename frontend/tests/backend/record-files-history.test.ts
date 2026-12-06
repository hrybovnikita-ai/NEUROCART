import { describe, expect, it } from "vitest";
import { PLATFORM_EVENTS, isPlatformEvent } from "@/lib/events/catalog";
import { WEBHOOK_EVENTS } from "@/lib/services/webhooks";
import { numericMutants, scoreMutations } from "@/lib/qa/mutation";
import { relativeDrift } from "@/lib/ai/drift";
import { DEFAULT_RESOURCE_LIMITS, evaluateResourcePressure } from "@/lib/resources/limits";
import { nextCronDate, validateCron } from "@/lib/scheduler/cron";

describe("record + file durability contracts", () => {
  it("publishes record.revision through event and webhook catalogs", () => {
    expect(isPlatformEvent("record.revision")).toBe(true);
    expect(PLATFORM_EVENTS).toContain("record.revision");
    expect(WEBHOOK_EVENTS).toContain("record.revision");
  });
});

describe("scheduler + resources + mutation acceptance", () => {
  it("schedules five-minute cron and blocks overloaded training", () => {
    expect(validateCron("*/5 * * * *")).toBe("*/5 * * * *");
    const next = nextCronDate("*/5 * * * *", new Date("2026-06-01T10:01:00Z"));
    expect(next.getTime()).toBeGreaterThan(new Date("2026-06-01T10:01:00Z").getTime());

    const pressure = evaluateResourcePressure(
      { cpuPercent: 95, ramMb: 4096, activeTrainJobs: 3, fileBytes: 60_000_000, scheduledTasks: 30 },
      DEFAULT_RESOURCE_LIMITS,
    );
    expect(pressure.ok).toBe(false);
    expect(pressure.hits.length).toBeGreaterThan(0);
  });

  it("mutation harness kills broken relative-drift implementations", () => {
    const score = scoreMutations(
      (a: number, b: number) => relativeDrift(a, b),
      [
        {
          name: "identity",
          run: (fn) => {
            if (Number(fn(10, 10)) !== 0) throw new Error("identity broken");
          },
        },
        {
          name: "double",
          run: (fn) => {
            if (Number(fn(10, 20)) <= 0) throw new Error("direction broken");
          },
        },
      ],
      numericMutants,
    );
    expect(score.killed).toBeGreaterThan(0);
    expect(score.score).toBeGreaterThan(0);
  });
});
