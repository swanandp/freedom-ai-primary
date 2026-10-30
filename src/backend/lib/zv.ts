import { ZodType } from "zod";
import type { ValidationTargets } from "hono";
import { zValidator } from "@hono/zod-validator";
import { clientErrorResponse } from "../../shared/responses";

export const zv = <T extends ZodType, Target extends keyof ValidationTargets>(
  target: Target,
  schema: T,
) =>
  zValidator(target, schema, (result, c) => {
    if (!result.success) {
      /**
       * @todo handle error properly
       */
      console.log(result);
      return c.json(clientErrorResponse("Bad Request", 400), 400);
    }
  });
