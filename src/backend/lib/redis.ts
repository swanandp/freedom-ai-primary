import { env } from "@backend/lib/env";
import { MiddlewareHandler } from "hono";
import Redis from "ioredis";

export const createRedisMiddleware = (): MiddlewareHandler => {
  let client: Redis | null = null;
  return async (c, next) => {
    if (!client) {
      client = new Redis({
        host: env.REDIS_HOST || "localhost",
        port: parseInt(env.REDIS_PORT || "6379"),
        password: env.REDIS_PASSWORD,
        db: parseInt(env.REDIS_DB || "0"),
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        keepAlive: 30000,
        connectTimeout: 10000,
        commandTimeout: 5000,
      });

      client.on("connect", () => {
        console.log("Redis connected successfully");
      });

      client.on("error", (error) => {
        console.error("Redis connection error:", error);
      });

      client.on("close", () => {
        console.log("Redis connection closed");
      });

      client.on("reconnecting", () => {
        console.log("Redis reconnecting...");
      });
    }

    c.redis = client;
    await next();
  };
};
