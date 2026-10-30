import { MiddlewareHandler } from "hono";
import { PrismaClient } from "@prisma/client";
import { env } from "@backend/lib/env";

export const createDbMiddleware = (): MiddlewareHandler => {
  let client: PrismaClient | null = null;

  return async (c, next) => {
    if (!client) {
      client = new PrismaClient({
        datasources: {
          db: {
            url: env.DATABASE_URL,
          },
        },
        log: env.NODE_ENV === "development" ? ["error"] : ["error"],
      });
      // Handle graceful shutdown
      process.on("beforeExit", async () => {
        await client?.$disconnect();
      });
    }

    c.db = client;
    await next();
  };
};
