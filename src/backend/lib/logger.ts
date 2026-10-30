import { trace } from "@opentelemetry/api";
import * as Sentry from "@sentry/node";
import { env } from "@backend/lib/env";

// Check if Sentry logging is enabled
const isSentryLoggingEnabled = env.SENTRY_ENABLE_LOGGING === "true";
// Get trace context for logging
function getTraceContext(): { traceId?: string; spanId?: string } {
  const activeSpan = trace.getActiveSpan();
  if (!activeSpan) return {};

  const spanContext = activeSpan.spanContext();
  return {
    traceId: spanContext.traceId,
    spanId: spanContext.spanId,
  };
}

function formatLog(level: string, message: string): string {
  const timestamp = new Date().toISOString();
  const { traceId, spanId } = getTraceContext();

  const traceInfo = traceId ? `[${traceId.slice(-8)}]` : "[no-trace]";
  const spanInfo = spanId ? `[${spanId.slice(-8)}]` : "";

  return `${timestamp} ${level.toUpperCase()} ${traceInfo}${spanInfo} ${message}`;
}

// Minimal logger with trace IDs and Sentry integration
// SpanId can be added later if required
export const logger = {
  debug: (message: string, ...args: any[]) => {
    console.debug(formatLog("debug", message), ...args);

    if (isSentryLoggingEnabled) {
      Sentry.logger.debug(message, { args });
      // Add breadcrumb for debugging
      Sentry.addBreadcrumb({
        message,
        category: "log",
        level: "debug",
        data: { args },
      });
    }
  },

  info: (message: string, ...args: any[]) => {
    console.info(formatLog("info", message), ...args);

    if (isSentryLoggingEnabled) {
      Sentry.logger.info(message, { args });
      // Add breadcrumb for info
      Sentry.addBreadcrumb({
        message,
        category: "log",
        level: "info",
        data: { args },
      });
    }
  },

  warn: (message: string, ...args: any[]) => {
    console.warn(formatLog("warn", message), ...args);

    if (isSentryLoggingEnabled) {
      Sentry.logger.warn(message, { args });
      // Add breadcrumb for warnings
      Sentry.addBreadcrumb({
        message,
        category: "log",
        level: "warning",
        data: { args },
      });
    }
  },

  error: (message: string, ...args: any[]) => {
    console.error(formatLog("error", message), ...args);

    if (isSentryLoggingEnabled) {
      Sentry.logger.error(message, { args });
      // Add breadcrumb for errors
      Sentry.addBreadcrumb({
        message,
        category: "log",
        level: "error",
        data: { args },
      });
    }
  },

  logException: (
    exception: unknown,
    context?: string,
    additionalData?: Record<string, any>,
    tags?: Record<string, string>,
    extra?: Record<string, any>,
  ) => {
    // Convert unknown error to Error object
    const error =
      exception instanceof Error ? exception : new Error(String(exception));

    const errorMessage = `Exception${context ? ` in ${context}` : ""}: ${error.message}`;
    const stackTrace = error.stack || "No stack trace available";

    console.error(formatLog("error", errorMessage), {
      stack: stackTrace,
      ...additionalData,
    });

    // Capture exception with Sentry
    Sentry.captureException(error, {
      tags: {
        context: context || "unknown",
        ...tags,
      },
      extra: {
        stackTrace,
        ...additionalData,
        ...extra,
      },
    });
  },
};

// Helper function to check if Sentry logging is enabled
export const isSentryEnabled = () => isSentryLoggingEnabled;

// Export individual methods for convenience
export const { debug, info, warn, error, logException } = logger;
