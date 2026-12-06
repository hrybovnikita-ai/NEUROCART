export type ResourceUsage = {
  cpuPercent: number;
  ramMb: number;
  activeTrainJobs: number;
  fileBytes: number;
  scheduledTasks: number;
};

export type ResourceLimits = {
  maxCpuPercent: number;
  maxRamMb: number;
  maxTrainJobs: number;
  maxFileBytes: number;
  maxScheduled: number;
};

export const DEFAULT_RESOURCE_LIMITS: ResourceLimits = {
  maxCpuPercent: 70,
  maxRamMb: 2048,
  maxTrainJobs: 2,
  maxFileBytes: 50 * 1024 * 1024,
  maxScheduled: 25,
};

export function evaluateResourcePressure(usage: ResourceUsage, limits: ResourceLimits) {
  const hits: string[] = [];
  if (usage.cpuPercent > limits.maxCpuPercent) hits.push("cpu");
  if (usage.ramMb > limits.maxRamMb) hits.push("ram");
  if (usage.activeTrainJobs >= limits.maxTrainJobs) hits.push("train_jobs");
  if (usage.fileBytes > limits.maxFileBytes) hits.push("files");
  if (usage.scheduledTasks >= limits.maxScheduled) hits.push("scheduler");
  return {
    ok: hits.length === 0,
    hits,
    usage,
    limits,
  };
}

export function canStartTraining(usage: ResourceUsage, limits: ResourceLimits) {
  return (
    usage.activeTrainJobs < limits.maxTrainJobs &&
    usage.cpuPercent <= limits.maxCpuPercent &&
    usage.ramMb <= limits.maxRamMb
  );
}
