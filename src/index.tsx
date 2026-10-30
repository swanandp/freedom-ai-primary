// IMPORTANT: Make sure to import `sentry.ts` at the top of your file.
import "@backend/sentry.ts";

import { Hono } from "hono";
import supertokens from "supertokens-node";

import { renderer } from "./renderer";
import api from "./backend";
import { cors } from "hono/cors";
import { supertokensConfig } from "@backend/lib/supertokens";
import { env } from "@backend/lib/env";
import { logger as customLogger } from "@backend/lib/logger";
import { loggerMiddleware } from "@backend/lib/logger-middleware";

import { prometheus } from "@hono/prometheus";
import { otel } from "@hono/otel";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { ConsoleSpanExporter } from "@opentelemetry/sdk-trace-node";
import * as Sentry from "@sentry/node";
import { HTTPException } from "hono/http-exception";

const sdk = new NodeSDK({
  traceExporter: new ConsoleSpanExporter(),
});

sdk.start();

supertokens.init(supertokensConfig);

const app = new Hono();

// Add Sentry error handler
app.onError((err, c) => {
  // Log the error to the console and to Sentry
  console.error("Error in app.onError", err);
  // Report _all_ unhandled errors.
  Sentry.captureException(err);
  if (err instanceof HTTPException) {
    return err.getResponse();
  }
  // Or just report errors which are not instances of HTTPException
  // Sentry.captureException(err);
  return c.json({ error: "Internal server error" }, 500);
});

app.use("*", (c, next) => {
  if ((c as any).session?.user?.email) {
    Sentry.setUser({
      email: (c as any).session.user.email,
    });
  }

  // Only set project tag if session has project data
  if (
    (c as any).session?.projectId !== undefined &&
    (c as any).session?.projectId !== null
  ) {
    Sentry.setTag("project_id", (c as any).session.projectId);
  }

  return next();
});

// Initialize Prometheus metrics
const { printMetrics, registerMetrics } = prometheus();

app.use("*", otel());
app.use("*", registerMetrics);
app.use("*", loggerMiddleware());

// Add Prometheus metrics endpoint BEFORE CORS middleware
app.get("/metrics", printMetrics);

app.use(
  cors({
    origin: env.HOST as string,
    allowHeaders: ["content-type", ...supertokens.getAllCORSHeaders()],
    allowMethods: ["GET", "PUT", "POST", "DELETE"],
    credentials: true,
  }),
);

app.get("/health", (c) => {
  customLogger.info("Health check requested");
  // Temporary test exception for Sentry
  // throw new Error("Test Sentry error");
  return c.json({ message: "FreedomAI Word Add-in API is running" });
});

app.get("/taskpane.html", async (c) => {
  return c.html(
    await renderer({
      entry: "/src/frontend/entry.tsx",
    }),
  );
});

// Office dialog start page (must be same origin as task pane).
app.get("/dialog.html", async (c) => {
  return c.html(
    await renderer({
      entry: "/src/frontend/dialog-entry.tsx",
    }),
  );
});

app.route("/api", api);

export default app;
