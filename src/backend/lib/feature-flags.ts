import { OpenFeature } from "@openfeature/server-sdk";
import { MiddlewareHandler } from "hono";
import { logger } from "@backend/lib/logger";

export interface FeatureFlagsClient {
  isEnabled(flagName: string, defaultValue?: boolean): Promise<boolean>;
  isSystemInstructionsEnabled(): Promise<boolean>;
}

export const createFeatureFlagsMiddleware = (): MiddlewareHandler => {
  let client: any = null;

  return async (c, next) => {
    if (!client) {
      client = OpenFeature.getClient();
    }

    const featureFlagsClient: FeatureFlagsClient = {
      async isEnabled(
        flagName: string,
        defaultValue: boolean = false,
      ): Promise<boolean> {
        try {
          const result = await client!.getBooleanValue(flagName, defaultValue);
          return result;
        } catch (error) {
          logger.error(`Failed to get feature flag ${flagName}`, {
            flagName,
            defaultValue,
            error: error instanceof Error ? error.message : String(error),
          });
          return defaultValue;
        }
      },

      async isSystemInstructionsEnabled(): Promise<boolean> {
        return this.isEnabled("use_system_prompt", false);
      },
    };

    c.featureFlags = featureFlagsClient;
    await next();
  };
};
