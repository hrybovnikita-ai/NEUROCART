/**
 * Lightweight mutation scoring for pure helpers (no paid mutation SaaS).
 * Applies deterministic numeric/string mutants and counts killed vs survived.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (...args: any[]) => unknown;

export type Mutant = { name: string; apply: (fn: AnyFn) => AnyFn };
export type MutationCase = { name: string; run: (fn: AnyFn) => void };

export function scoreMutations(original: AnyFn, cases: MutationCase[], mutants: Mutant[]) {
  let killed = 0;
  let survived = 0;
  const details: Array<{ mutant: string; killed: boolean; error?: string }> = [];

  for (const mutant of mutants) {
    const fn = mutant.apply(original);
    let dead = false;
    let error: string | undefined;
    for (const testCase of cases) {
      try {
        testCase.run(fn);
      } catch (err) {
        dead = true;
        error = err instanceof Error ? err.message : String(err);
        break;
      }
    }
    if (dead) killed += 1;
    else survived += 1;
    details.push({ mutant: mutant.name, killed: dead, error });
  }

  const total = mutants.length || 1;
  return {
    killed,
    survived,
    score: killed / total,
    details,
  };
}

export const numericMutants: Mutant[] = [
  { name: "identity", apply: (fn) => fn },
  { name: "always-zero", apply: () => () => 0 },
  { name: "negate", apply: (fn) => (...args: unknown[]) => -Number(fn(...args)) },
  {
    name: "plus-one",
    apply: (fn) => (...args: unknown[]) => Number(fn(...args)) + 1,
  },
];
