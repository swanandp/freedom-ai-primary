import { Queue } from "bullmq";
import Redis from "ioredis";
import { SessionContainer } from "supertokens-node/recipe/session";
import { PrismaClient } from "@prisma/client";
import { FeatureFlagsClient } from "@backend/lib/feature-flags";

declare module "hono" {
  interface Context {
    queue: Queue;
    redis: Redis;
    db: PrismaClient;
    featureFlags: FeatureFlagsClient;
  }
  interface HonoRequest {
    session?: SessionContainer;
  }
}
