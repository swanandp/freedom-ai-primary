import * as Sentry from "@sentry/react";

interface LogExceptionOptions {
  component?: string;
  action?: string;
  tags?: Record<string, string>;
  extra?: Record<string, any>;
  level?: "error" | "warning" | "info" | "debug";
}

/**
 * Logs an exception to Sentry with consistent formatting and context
 * @param error - The error to log
 * @param message - Optional custom message
 * @param options - Additional context and configuration
 */
export function logException(
  error: Error | unknown,
  message?: string,
  options: LogExceptionOptions = {},
): void {
  const { component, action, tags = {}, extra = {}, level = "error" } = options;

  // Create a standardized error message
  const errorMessage =
    message || (error instanceof Error ? error.message : String(error));

  // Always log to console for local debugging
  console.error(
    `[${component || "Unknown"}] ${action || "Unknown action"}:`,
    errorMessage,
    error,
  );

  // Add component and action to tags if provided
  const allTags = {
    ...tags,
    ...(component && { component }),
    ...(action && { action }),
  };

  // Capture the exception with Sentry (silently skips if not configured)
  Sentry.captureException(error, {
    tags: allTags,
    extra: {
      ...extra,
      ...(message && { customMessage: message }),
    },
    level,
  });
}

/**
 * Logs a message to Sentry with breadcrumb and optional exception capture
 * @param message - The message to log
 * @param options - Additional context and configuration
 */
export function logMessage(
  message: string,
  options: LogExceptionOptions = {},
): void {
  const { component, action, tags = {}, extra = {}, level = "info" } = options;

  // Always log to console for local debugging
  console.log(
    `[${component || "Unknown"}] ${action || "Unknown action"}:`,
    message,
  );

  // Add breadcrumb for context (silently skips if not configured)
  Sentry.addBreadcrumb({
    message,
    category: component || "general",
    level,
    data: {
      ...extra,
      ...(action && { action }),
    },
  });

  // Add component and action to tags if provided
  const allTags = {
    ...tags,
    ...(component && { component }),
    ...(action && { action }),
  };

  // Capture message as an event (silently skips if not configured)
  Sentry.captureMessage(message, {
    tags: allTags,
    extra,
    level,
  });
}
