import { Hono } from "hono";
import bootstrapController from "./bootstrap.controller";

const bootstrapRouter = new Hono();

// Mount the controller
bootstrapRouter.route("/", bootstrapController);

export default bootstrapRouter;
