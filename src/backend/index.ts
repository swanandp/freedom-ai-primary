import "@backend/sentry.ts";

import { Hono } from "hono";
import { otel } from "@hono/otel";
import { createQueueMiddleware } from "@backend/lib/queue";
import { createRedisMiddleware } from "@backend/lib/redis";
import { createDbMiddleware } from "@backend/lib/db";
import v1api from "./api/v1";
import { supertokensMiddleware } from "@backend/lib/supertokens";
import { createFeatureFlagsMiddleware } from "./lib/feature-flags";

const app = new Hono();

// Add OpenTelemetry middleware for tracing and metrics
app.use("*", otel());

app.use("*", supertokensMiddleware());

app.use("*", createRedisMiddleware());
app.use("*", createDbMiddleware());
app.use("*", createFeatureFlagsMiddleware());
app.use("*", createQueueMiddleware());

const routes = app.route("/v1", v1api);

export default app;
export type AppType = typeof routes;
