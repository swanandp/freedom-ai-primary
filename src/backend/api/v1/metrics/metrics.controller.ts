import { zv } from "@backend/lib/zv";
import { successResponse, internalServerError } from "@shared/responses";
import { Hono } from "hono";
import { z } from "zod";
import { logException } from "@backend/lib/logger";

const wordMetricsSchema = z.object({
  name: z.string(),
  metricType: z.enum(["counter"]),
  value: z.number(),
  attributes: z.record(z.string(), z.any()).optional(),
});

const metrics = new Hono().post(
  "/track",
  zv("json", wordMetricsSchema),
  async (c) => {
    try {
      const body = c.req.valid("json");
      console.log("Frontend Metrics:", body);
      return c.json(successResponse(null, 202), 202);
    } catch (error) {
      logException(error, "trackMetrics");
      return c.json(internalServerError("Failed to track metrics", 500), 500);
    }
  },
);

export default metrics;
