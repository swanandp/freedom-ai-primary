import { Hono } from "hono";
import DocumentService from "./document.service";
import { Dependency } from "@backend/lib/dependency";
import {
  clientErrorResponse,
  internalServerError,
  successResponse,
} from "@shared/responses";

const document = new Hono()
  .use(
    new Dependency((c) => new DocumentService(c.db)).middleware(
      "documentService",
    ),
  )
  // POST /v1/document - Create new document
  .post("/", async (c) => {
    try {
      const userId = c.req.session?.getUserId();
      if (!userId) {
        return c.json(clientErrorResponse("Unauthorized", 401), 401);
      }
      const newDocument = await c.var.documentService.createDocument({
        userId,
      });

      return c.json(successResponse(newDocument, 201), 201);
    } catch (error) {
      return c.json(internalServerError("Failed to create document", 500), 500);
    }
  });

export default document;
