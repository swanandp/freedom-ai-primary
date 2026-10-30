import { Hono } from "hono";
import { BootstrapService } from "./bootstrap.service";
import { Dependency } from "@backend/lib/dependency";
import { PrismaClient } from "@prisma/client";
import { successResponse, internalServerError } from "@shared/responses";
import { logException } from "@backend/lib/logger";

// Extend Hono context for this controller
type BootstrapContext = {
  Variables: {
    bootstrapService: BootstrapService;
  };
  db: PrismaClient;
};

const bootstrapController = new Hono<BootstrapContext>()
  .use(
    new Dependency((c) => new BootstrapService(c.db)).middleware(
      "bootstrapService",
    ),
  )
  // GET /bootstrap - Get feature flags and configuration
  .get("/", async (c) => {
    try {
      // Use injected service from context
      const bootstrapService = c.var.bootstrapService;
      const features = await bootstrapService.getAllFeatureFlags();
      return c.json(
        successResponse(
          {
            message: "Feature flags retrieved successfully",
            features: features,
          },
          200,
        ),
      );
    } catch (error) {
      logException(error, "getFeatureFlags");
      return c.json(
        internalServerError("Failed to retrieve feature flags", 500),
        500,
      );
    }
  });

export default bootstrapController;
