export const PLATFORM_EVENTS = [
  "product.created",
  "product.updated",
  "order.created",
  "order.updated",
  "customer.created",
  "report.generated",
  "backup.completed",
  "ai.prediction",
  "scheduler.fired",
  "schema.snapshot",
  "record.revision",
  "file.uploaded",
  "file.deleted",
  "ai.drift.detected",
  "ai.neural.saved",
  "qa.bug.reported",
  "resource.limit.hit",
] as const;

export type PlatformEvent = (typeof PLATFORM_EVENTS)[number];

export function isPlatformEvent(value: string): value is PlatformEvent {
  return (PLATFORM_EVENTS as readonly string[]).includes(value);
}
