// Import with `import * as Sentry from "@sentry/node"` if you are using ESM
import * as Sentry from "@sentry/node";
import { env } from "@backend/lib/env";

Sentry.init({
  dsn: env.SENTRY_DSN,
  integrations: [
    // send console.log, console.warn, and console.error calls as logs to Sentry
    Sentry.consoleLoggingIntegration({ levels: ["log", "warn", "error"] }),
    // HTTP integration for automatic HTTP instrumentation
    Sentry.httpIntegration(),
    // Node.js integration for automatic Node.js instrumentation
    // Sentry.nodeIntegration(),
  ],
  // Enable logs to be sent to Sentry
  enableLogs: true,
  tracesSampleRate: 1.0,
  sendDefaultPii: true,
});
