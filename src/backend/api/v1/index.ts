import { Hono } from "hono";
import auth from "./auth";
import document from "./document";
import assistant from "./assistant/assistant.controller";
import metrics from "./metrics/metrics.controller";
import attachmentController from "./attachment/attachment.controller";
import { bootstrapRouter } from "./bootstrap";
import systemInstructions from "./system-instructions";
import playbookController from "./playbook/playbook.controller";
import playbookAgentController from "./playbook-agent/playbook-agent.controller";
import proofreadController from "./proofread/proofread.controller";

const api = new Hono()
  .route("/auth", auth)
  .route("/document", document)
  .route("/assistant", assistant)
  .route("/metrics", metrics)
  .route("/storage", attachmentController)
  .route("/bootstrap", bootstrapRouter)
  .route("/system-instructions", systemInstructions)
  .route("/playbooks", playbookController)
  .route("/playbooks", playbookAgentController)
  .route("/proofread", proofreadController);
export default api;
