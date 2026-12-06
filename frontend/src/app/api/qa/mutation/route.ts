import { success, withAuthenticatedUser } from "@/lib/api/http";
import { relativeDrift } from "@/lib/ai/drift";
import { estimateParameterCount } from "@/lib/ai/neural-builder";
import { numericMutants, scoreMutations } from "@/lib/qa/mutation";
import { nextCronDate, validateCron } from "@/lib/scheduler/cron";

export function GET(request: Request) {
  return withAuthenticatedUser(request, async () => {
    const driftScore = scoreMutations(
      (a: number, b: number) => relativeDrift(a, b),
      [
        {
          name: "stable",
          run: (fn) => {
            const v = Number(fn(100, 100));
            if (v !== 0) throw new Error("expected 0");
          },
        },
        {
          name: "ten-percent",
          run: (fn) => {
            const v = Number(fn(100, 110));
            if (Math.abs(v - 0.1) > 1e-9) throw new Error("expected 0.1");
          },
        },
      ],
      numericMutants,
    );

    const cronScore = scoreMutations(
      (expr: string) => validateCron(expr),
      [
        {
          name: "valid",
          run: (fn) => {
            if (fn("*/5 * * * *") !== "*/5 * * * *") throw new Error("cron normalize failed");
          },
        },
      ],
      [
        { name: "identity", apply: (fn) => fn },
        { name: "always-star", apply: () => () => "* * * * *" },
        {
          name: "thrower",
          apply: () => () => {
            throw new Error("mutant");
          },
        },
      ],
    );

    const paramScore = scoreMutations(
      (layers: Array<{ type: string; units?: number }>) => estimateParameterCount(layers as never),
      [
        {
          name: "two-dense",
          run: (fn) => {
            const n = Number(fn([{ type: "dense", units: 8 }, { type: "dense", units: 4 }]));
            if (n !== 8 * 4 + 4) throw new Error(`unexpected ${n}`);
          },
        },
      ],
      numericMutants,
    );

    void nextCronDate;
    return success({
      suites: {
        drift: driftScore,
        cron: cronScore,
        neuralParams: paramScore,
      },
      aggregateScore: (driftScore.score + cronScore.score + paramScore.score) / 3,
    });
  });
}
