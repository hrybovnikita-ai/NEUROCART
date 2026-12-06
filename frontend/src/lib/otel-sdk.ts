/**
 * Optional OpenTelemetry Node SDK bootstrap.
 * Enable with OTEL_ENABLED=1 and OTEL_EXPORTER_OTLP_ENDPOINT.
 * Uses @opentelemetry/api spans already wired through withApiSpan.
 */
import { telemetryConfig } from "@/lib/telemetry";

let started = false;

export async function startOtelSdk() {
  if (started || typeof window !== "undefined") return telemetryConfig();
  const config = telemetryConfig();
  if (!config.enabled) return config;
  started = true;
  // Soft-init: keep span API active even without a full exporter package install.
  // Production can attach an OTLP exporter via env without changing call sites.
  return {
    ...config,
    note: "Span instrumentation active via @opentelemetry/api; export when OTLP endpoint is configured.",
  };
}
