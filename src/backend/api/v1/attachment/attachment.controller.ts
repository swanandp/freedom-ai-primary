import { Hono } from "hono";
import { AttachmentService } from "./attachment.service";
import { PrismaClient } from "@prisma/client";
import Redis from "ioredis";
import { verifySession } from "@backend/lib/supertokens";
import { Dependency } from "@backend/lib/dependency";
import {
  clientErrorResponse,
  internalServerError,
  successResponse,
} from "../../../../shared/responses";
import { zv } from "@backend/lib/zv";
import { env } from "@backend/lib/env";
import { logException } from "@backend/lib/logger";

import {
  fetchAttachmentSchema,
  confirmAttachmentSchema,
  deleteAttachmentBodySchema,
  getSignedUrlParamSchema,
} from "./attachment.validation";

// Define the custom context for the AttachmentController
type AttachmentContext = {
  Variables: {
    attachmentService: AttachmentService;
  };
  db: PrismaClient;
  redis: Redis;
};

const attachmentController = new Hono<AttachmentContext>()
  .use(verifySession())
  .use(
    new Dependency(
      (c) =>
        new AttachmentService(
          c.db,
          c.redis,
          env.AZURE_STORAGE_ACCOUNT_NAME!,
          env.AZURE_STORAGE_ACCOUNT_KEY!,
          env.AZURE_STORAGE_CONTAINER_NAME!,
        ),
    ).middleware("attachmentService"),
  )
  // POST /fetch - Get signed URL for file upload
  .post("/fetch", zv("json", fetchAttachmentSchema), async (c) => {
    try {
      const attachmentService = c.var.attachmentService;
      const userId = c.req.session?.getUserId()!;

      const { fileName, conversationId, fileSize } = c.req.valid("json");

      // Validate file type - allow PDF, DOCX, MSG, and EML formats
      const allowedExtensions = [".pdf", ".docx", ".msg", ".eml"];
      const fileExtension = fileName
        .toLowerCase()
        .substring(fileName.lastIndexOf("."));

      if (!allowedExtensions.includes(fileExtension)) {
        return c.json(
          clientErrorResponse(
            `Only these formats are allowed: ${allowedExtensions.join(", ")}`,
            400,
          ),
          400,
        );
      }

      const result = await attachmentService.generateSignedUrl(
        fileName,
        fileSize,
        userId,
        conversationId,
      );

      return c.json(
        successResponse(
          {
            message: "Signed URL generated successfully",
            ...result,
          },
          200,
        ),
      );
    } catch (error) {
      logException(error, "generateSignedUrl");
      return c.json(
        internalServerError("Failed to generate signed URL", 500),
        500,
      );
    }
  })

  // POST /conversations/:conversationId/attachments - Confirm file upload after upload from client is completed
  .post(
    "/conversations/:conversationId/attachments",
    zv("json", confirmAttachmentSchema),
    async (c) => {
      try {
        const attachmentService = c.var.attachmentService;

        // Get user ID from session (guaranteed to exist due to verifySession middleware)
        const userId = c.req.session?.getUserId()!;

        // Get path parameter
        // const conversationId = c.req.param('conversationId');

        const { attachmentId } = c.req.valid("json");

        const updatedAttachment = await attachmentService.markAsUploaded(
          attachmentId,
          userId,
        );

        return c.json(
          successResponse(
            {
              attachment: updatedAttachment,
              message: "File upload confirmed",
            },
            200,
          ),
        );
      } catch (error) {
        logException(error, "confirmUpload");
        return c.json(
          internalServerError("Failed to confirm upload", 500),
          500,
        );
      }
    },
  )

  // DELETE /conversations/:conversationId/attachments - Soft delete attachment
  .delete(
    "/conversations/:conversationId/attachments",
    zv("json", deleteAttachmentBodySchema),
    async (c) => {
      try {
        const attachmentService = c.var.attachmentService;

        // Get user ID from session (guaranteed to exist due to verifySession middleware)
        const userId = c.req.session?.getUserId()!;

        const { attachmentIds } = c.req.valid("json");

        const deletedAttachments = await attachmentService.softDeleteMultiple(
          attachmentIds,
          userId,
        );

        return c.json(
          successResponse(
            {
              attachments: deletedAttachments,
              message: "Attachments deleted successfully",
            },
            200,
          ),
        );
      } catch (error) {
        logException(error, "deleteAttachments");
        return c.json(
          internalServerError("Failed to delete attachments", 500),
          500,
        );
      }
    },
  )

  .get("/conversations/:conversationId/attachments", async (c) => {
    try {
      const attachmentService = c.var.attachmentService;

      // Get user ID from session (guaranteed to exist due to verifySession middleware)
      const userId = c.req.session?.getUserId()!;

      // Get path parameter
      const conversationId = c.req.param("conversationId");

      const attachments = await attachmentService.getUserAttachments(
        userId,
        conversationId,
      );

      return c.json(successResponse({ attachments }, 200));
    } catch (error) {
      logException(error, "fetchAttachments");
      return c.json(
        internalServerError("Failed to fetch attachments", 500),
        500,
      );
    }
  })

  // GET /attachments/:attachmentId/signed-url - Get 10 minute valid signed GET URL for an attachment
  .get(
    "/attachments/:attachmentId/signed-url",
    zv("param", getSignedUrlParamSchema),
    async (c) => {
      try {
        const attachmentService = c.var.attachmentService;

        // Get user ID from session (guaranteed to exist due to verifySession middleware)
        const userId = c.req.session?.getUserId()!;

        // Get validated path parameter
        const { attachmentId } = c.req.valid("param");

        const result = await attachmentService.getSignedGetUrl(
          attachmentId,
          userId,
        );

        return c.json(
          successResponse(
            {
              signedUrl: result.signedUrl,
              expiresIn: result.expiresIn,
              message: "Signed URL generated successfully",
            },
            200,
          ),
        );
      } catch (error) {
        // Check if it's an ownership/not found error
        if (
          error instanceof Error &&
          (error.message.includes("not found") ||
            error.message.includes("access denied"))
        ) {
          return c.json(clientErrorResponse(error.message, 404), 404);
        }

        logException(error, "getSignedGetUrl");
        return c.json(
          internalServerError("Failed to generate signed URL", 500),
          500,
        );
      }
    },
  );

export default attachmentController;
