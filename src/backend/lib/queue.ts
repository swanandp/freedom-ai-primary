import { Queue } from "bullmq";
import { MiddlewareHandler } from "hono";

export const createQueueMiddleware = (): MiddlewareHandler => {
  let queue: Queue | null = null;
  return async (c, next) => {
    if (!queue && c.redis) {
      queue = new Queue("global-queue", {
        connection: c.redis,
        defaultJobOptions: {
          removeOnComplete: 10,
          removeOnFail: 5,
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 2000,
          },
        },
      });
    }
    c.set("queue", queue);
    await next();
  };
};
