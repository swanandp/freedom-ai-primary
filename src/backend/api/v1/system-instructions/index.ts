import { Hono } from "hono";
import { verifySession } from "@backend/lib/supertokens";
import {
  clientErrorResponse,
  successResponse,
  internalServerError,
} from "@shared/responses";
import { logger } from "@backend/lib/logger";

const systemInstructions = new Hono()
  .use(verifySession())
  .get("/", async (c) => {
    const userId = c.req.session?.getUserId();

    if (!userId) {
      return c.json(clientErrorResponse("Unauthorized", 401), 401);
    }

    // Check if system instructions feature is enabled
    const isSystemInstructionsEnabled =
      await c.featureFlags.isSystemInstructionsEnabled();
    if (!isSystemInstructionsEnabled) {
      return c.json(
        clientErrorResponse("System instructions feature is disabled", 403),
        403,
      );
    }

    try {
      // Get system instructions from Redis
      const instructions = await c.redis.get(`system_instructions:${userId}`);

      return c.json(
        successResponse(
          {
            instructions: instructions || "",
          },
          200,
        ),
      );
    } catch (error) {
      console.error("Failed to fetch system instructions:", error);
      return c.json(
        internalServerError("Failed to fetch system instructions", 500),
        500,
      );
    }
  })
  .post("/", async (c) => {
    const userId = c.req.session?.getUserId();

    if (!userId) {
      return c.json(clientErrorResponse("Unauthorized", 401), 401);
    }

    // Check if system instructions feature is enabled
    const isSystemInstructionsEnabled =
      await c.featureFlags.isSystemInstructionsEnabled();
    if (!isSystemInstructionsEnabled) {
      return c.json(
        clientErrorResponse("System instructions feature is disabled", 403),
        403,
      );
    }

    try {
      const { instructions } = await c.req.json();

      if (typeof instructions !== "string") {
        return c.json(
          clientErrorResponse("Instructions must be a string", 400),
          400,
        );
      }

      // Trim whitespace from instructions
      const trimmedInstructions = instructions.trim();

      // If instructions are empty after trimming, remove them from Redis
      if (trimmedInstructions === "") {
        await c.redis.del(`system_instructions:${userId}`);
        logger.info("System instructions removed", { userId });
      } else {
        // Save system instructions to Redis
        await c.redis.set(`system_instructions:${userId}`, trimmedInstructions);
        logger.info("System instructions updated", {
          userId,
          instructionsLength: trimmedInstructions.length,
          instructionsPreview:
            trimmedInstructions.substring(0, 100) +
            (trimmedInstructions.length > 100 ? "..." : ""),
        });
      }

      return c.json(
        successResponse(
          {
            message:
              trimmedInstructions === ""
                ? "System instructions removed successfully"
                : "System instructions saved successfully",
          },
          200,
        ),
      );
    } catch (error) {
      console.error("Failed to save system instructions:", error);
      return c.json(
        internalServerError("Failed to save system instructions", 500),
        500,
      );
    }
  });

export default systemInstructions;
