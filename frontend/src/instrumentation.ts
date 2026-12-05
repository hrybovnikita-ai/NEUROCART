/**
 * Next.js instrumentation hook.
 * Spans are always available via `@opentelemetry/api` (see telemetry.ts).
 * Optional OTLP exporters can be added later without breaking the build.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") return;
  const enabled =
    process.env.OTEL_ENABLED === "1" || Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim());
  if (!enabled) return;

  console.info("[telemetry] OpenTelemetry API spans enabled", {
    service: process.env.OTEL_SERVICE_NAME ?? "neurocart-api",
    endpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? "in-process",
  });
}
