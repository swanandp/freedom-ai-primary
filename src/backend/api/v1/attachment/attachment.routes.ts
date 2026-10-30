import { Hono } from "hono";
import attachmentController from "./attachment.controller";

const attachmentRouter = new Hono();

// Mount the controller
attachmentRouter.route("/", attachmentController);

export default attachmentRouter;
