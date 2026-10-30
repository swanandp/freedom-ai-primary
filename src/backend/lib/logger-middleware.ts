import { Context, Next } from "hono";
import { logger } from "./logger";

export const loggerMiddleware = () => {
  return async (c: Context, next: Next) => {
    const start = Date.now();
    const method = c.req.method;
    const url = c.req.url;

    logger.info(`${method} ${url} - Request started`);

    try {
      await next();
    } catch (error) {
      logger.error(
        `${method} ${url} - Request failed:`,
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    } finally {
      const duration = Date.now() - start;
      const status = c.res.status;

      logger.info(
        `${method} ${url} - Request completed (${status}) in ${duration}ms`,
      );
    }
  };
};
