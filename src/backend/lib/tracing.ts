import { trace } from "@opentelemetry/api";
import * as Sentry from "@sentry/node";

// Create a custom span that works with both OTEL and Sentry
export function createSpan(
  name: string,
  operation: string,
  fn: () => Promise<any> | any,
) {
  const tracer = trace.getTracer("freedomai-app");

  return tracer.startActiveSpan(name, (span) => {
    // Set span attributes
    span.setAttributes({
      "operation.name": operation,
      "service.name": "freedomai-word-addin",
    });

    // Create Sentry transaction
    return Sentry.startSpan(
      {
        name,
        op: operation,
      },
      (sentrySpan) => {
        try {
          const result = fn();

          // Handle both sync and async functions
          if (result && typeof result.then === "function") {
            return result.then(
              (res: any) => {
                span.setStatus({ code: 1 }); // OK
                span.end();
                sentrySpan.setStatus({ code: 1 });
                return res;
              },
              (err: any) => {
                span.setStatus({ code: 2, message: err.message }); // ERROR
                span.recordException(err);
                span.end();
                sentrySpan.setStatus({ code: 2, message: err.message });
                throw err;
              },
            );
          } else {
            // Sync function
            span.setStatus({ code: 1 }); // OK
            span.end();
            sentrySpan.setStatus({ code: 1 });
            return result;
          }
        } catch (error) {
          span.setStatus({ code: 2, message: (error as Error).message }); // ERROR
          span.recordException(error as Error);
          span.end();
          sentrySpan.setStatus({ code: 2, message: (error as Error).message });
          throw error;
        }
      },
    );
  });
}

// Helper to add custom attributes to current span
export function addSpanAttributes(
  attributes: Record<string, string | number | boolean>,
) {
  const activeSpan = trace.getActiveSpan();
  if (activeSpan) {
    activeSpan.setAttributes(attributes);
  }

  // Also add to Sentry scope
  Sentry.setContext("span_attributes", attributes);
}

// Helper to add events to current span
export function addSpanEvent(name: string, attributes?: Record<string, any>) {
  const activeSpan = trace.getActiveSpan();
  if (activeSpan) {
    activeSpan.addEvent(name, attributes);
  }

  // Also add breadcrumb to Sentry
  Sentry.addBreadcrumb({
    message: name,
    category: "span_event",
    level: "info",
    data: attributes,
  });
}
