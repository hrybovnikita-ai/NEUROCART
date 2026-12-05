import { trace, context, SpanStatusCode, type Span } from "@opentelemetry/api";

const tracer = trace.getTracer("neurocart-api", "1.0.0");

export function startApiSpan(name: string, attributes?: Record<string, string | number | boolean>) {
  return tracer.startSpan(name, {
    attributes: {
      "service.name": "neurocart-api",
      ...attributes,
    },
  });
}

export async function withApiSpan<T>(
  name: string,
  attributes: Record<string, string | number | boolean> | undefined,
  fn: (span: Span) => Promise<T>,
): Promise<T> {
  const span = startApiSpan(name, attributes);
  try {
    return await context.with(trace.setSpan(context.active(), span), async () => fn(span));
  } catch (error) {
    span.recordException(error instanceof Error ? error : new Error(String(error)));
    span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    span.end();
  }
}

export function telemetryConfig() {
  return {
    enabled: Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim() || process.env.OTEL_ENABLED === "1"),
    serviceName: process.env.OTEL_SERVICE_NAME ?? "neurocart-api",
    endpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? null,
  };
}
