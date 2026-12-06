export type DriftSample = { metric: number };

export function relativeDrift(baseline: number, current: number): number {
  if (!Number.isFinite(baseline) || !Number.isFinite(current)) return Number.POSITIVE_INFINITY;
  if (baseline === 0) return Math.abs(current) > 0 ? Number.POSITIVE_INFINITY : 0;
  return Math.abs(current - baseline) / Math.abs(baseline);
}

export function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function detectMetricDrift(input: {
  baseline: number;
  current: number;
  threshold?: number;
}) {
  const threshold = input.threshold ?? 0.15;
  const drift = relativeDrift(input.baseline, input.current);
  return {
    baseline: input.baseline,
    current: input.current,
    drift,
    threshold,
    drifted: drift > threshold,
  };
}

export function detectDistributionShift(
  baselineSamples: number[],
  currentSamples: number[],
  threshold = 0.15,
) {
  const baselineMean = mean(baselineSamples);
  const currentMean = mean(currentSamples);
  return detectMetricDrift({ baseline: baselineMean, current: currentMean, threshold });
}
