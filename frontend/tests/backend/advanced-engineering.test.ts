import { describe, expect, it } from "vitest";
import { detectMetricDrift, relativeDrift } from "@/lib/ai/drift";
import { estimateParameterCount, validateNeuralGraph } from "@/lib/ai/neural-builder";
import { PLATFORM_EVENTS, isPlatformEvent } from "@/lib/events/catalog";
import { assertContract, resourceSnapshotContract, qaSummaryContract } from "@/lib/qa/contracts";
import { numericMutants, scoreMutations } from "@/lib/qa/mutation";
import { DEFAULT_RESOURCE_LIMITS, canStartTraining, evaluateResourcePressure } from "@/lib/resources/limits";
import { nextCronDate, validateCron } from "@/lib/scheduler/cron";

describe("advanced task scheduler cron", () => {
  it("validates and resolves next run", () => {
    expect(validateCron("*/5 * * * *")).toBe("*/5 * * * *");
    const next = nextCronDate("0 0 * * *", new Date("2026-01-01T12:00:00"));
    expect(next.getHours()).toBe(0);
    expect(next.getMinutes()).toBe(0);
    expect(() => validateCron("bad")).toThrow();
  });
});

describe("event catalog", () => {
  it("includes engineering events", () => {
    expect(isPlatformEvent("scheduler.fired")).toBe(true);
    expect(isPlatformEvent("ai.drift.detected")).toBe(true);
    expect(isPlatformEvent("record.revision")).toBe(true);
    expect(PLATFORM_EVENTS.length).toBeGreaterThanOrEqual(17);
    expect(isPlatformEvent("unknown.event")).toBe(false);
  });
});

describe("neural builder", () => {
  it("estimates parameters and rejects invalid graphs", () => {
    const layers = [
      { type: "dense" as const, units: 8 },
      { type: "relu" as const },
      { type: "dense" as const, units: 4 },
    ];
    expect(estimateParameterCount(layers)).toBe(36);
    expect(validateNeuralGraph(layers).parameterEstimate).toBe(36);
    expect(() => validateNeuralGraph([{ type: "relu" }, { type: "tanh" }])).toThrow();
  });
});

describe("drift detection", () => {
  it("flags relative drift above threshold", () => {
    expect(relativeDrift(100, 100)).toBe(0);
    expect(detectMetricDrift({ baseline: 1, current: 1.5, threshold: 0.15 }).drifted).toBe(true);
    expect(detectMetricDrift({ baseline: 1, current: 1.05, threshold: 0.15 }).drifted).toBe(false);
  });
});

describe("resource management", () => {
  it("blocks training when quotas are exceeded", () => {
    const ok = evaluateResourcePressure(
      { cpuPercent: 10, ramMb: 512, activeTrainJobs: 0, fileBytes: 10, scheduledTasks: 1 },
      DEFAULT_RESOURCE_LIMITS,
    );
    expect(ok.ok).toBe(true);
    expect(
      canStartTraining(
        { cpuPercent: 10, ramMb: 512, activeTrainJobs: 2, fileBytes: 10, scheduledTasks: 1 },
        DEFAULT_RESOURCE_LIMITS,
      ),
    ).toBe(false);
  });
});

describe("api contracts", () => {
  it("accepts resource snapshot shape", () => {
    const parsed = assertContract(resourceSnapshotContract, {
      limits: DEFAULT_RESOURCE_LIMITS,
      usage: { cpuPercent: 1, ramMb: 100, activeTrainJobs: 0, fileBytes: 0, scheduledTasks: 0 },
      pressure: { ok: true, hits: [] },
      trainingAllowed: true,
    });
    expect(parsed.trainingAllowed).toBe(true);
  });

  it("accepts qa summary suite map", () => {
    const parsed = assertContract(qaSummaryContract, {
      role: "ADMIN",
      permissions: ["products:read"],
      suites: { unit: "vitest", a11y: "playwright" },
    });
    expect(parsed.suites.unit).toBe("vitest");
  });
});

describe("mutation testing harness", () => {
  it("kills trivial numeric mutants", () => {
    const score = scoreMutations(
      (a: number, b: number) => relativeDrift(a, b),
      [
        {
          name: "zero",
          run: (fn) => {
            if (Number(fn(10, 10)) !== 0) throw new Error("fail");
          },
        },
      ],
      numericMutants,
    );
    expect(score.killed).toBeGreaterThan(0);
    expect(score.score).toBeGreaterThan(0);
  });
});
