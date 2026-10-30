import { Hono } from "hono";
import { z } from "zod";
import { UIMessage } from "ai";
import {
  successResponse,
  clientErrorResponse,
  internalServerError,
} from "@shared/responses";
import AssistantService, {
  CreateConversationData,
} from "@backend/api/v1/assistant/assistant.service";
import { Dependency } from "@backend/lib/dependency";
import { zv } from "@backend/lib/zv";
import { env } from "@backend/lib/env";
import { AttachmentService } from "@backend/api/v1/attachment/attachment.service";
import { logException } from "@backend/lib/logger";

import ChatAgentService from "@backend/agent/agent.service";
import { commentSchema, documentElementSchema } from "@shared/tools/schema";
import { promptSuggestionsController } from "./index";

const createConversationSchema = z.object({
  documentId: z.string().optional(),
});

const chatRequestSchema = z.object({
  messages: z
    .object({
      id: z.string(),
      role: z.enum(["user", "assistant", "system"]),
      parts: z.array(z.any()),
      metadata: z.any().optional(),
    })
    .array(),
  document: z
    .object({
      comments: z.array(commentSchema),
      paragraphs: z.array(documentElementSchema),
    })
    .optional(),
  attachmentIds: z.array(z.string()).default([]),
  selectionContext: z
    .object({
      text: z.string().optional().describe("Selected text in the document"),
      paragraphIds: z
        .string()
        .array()
        .optional()
        .describe("IDs of selected paragraphs"),
    })
    .nullable()
    .optional()
    .describe("Context of the current selection in the document"),
});

const updateTitleSchema = z.object({
  title: z.string().min(1),
});

const saveMessageParamSchema = z.object({
  id: z.string(),
});

const saveMessageSchema = z.object({
  messages: z
    .object({
      id: z.string(),
      role: z.enum(["user", "assistant", "system"]),
      parts: z.array(z.any()),
      metadata: z.any().optional(),
    })
    .array(),
});

const conversationsQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .default("1")
    .transform((val) => parseInt(val)),
  limit: z
    .string()
    .optional()
    .default("10")
    .transform((val) => parseInt(val)),
  documentId: z.string().optional(),
  search: z.string().optional(),
});

const assistantController = new Hono()
  .use(new Dependency(() => new ChatAgentService()).middleware("agentService"))
  .use(
    new Dependency((c) => new AssistantService(c.db)).middleware(
      "assistantService",
    ),
  )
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
  // POST /v1/assistant/conversations - Create a new conversation
  .post("/conversations", zv("json", createConversationSchema), async (c) => {
    try {
      const userId = c.req.session?.getUserId();
      if (!userId) {
        return c.json(clientErrorResponse("Unauthorized", 401), 401);
      }

      const body = c.req.valid("json");
      const conversationData: CreateConversationData = {
        userId,
        title: "New Conversation",
        documentId: body.documentId,
      };

      const conversation =
        await c.var.assistantService.createConversation(conversationData);

      return c.json(successResponse(conversation, 201));
    } catch (error) {
      logException(error, "createConversation");
      return c.json(
        internalServerError("Failed to create conversation", 500),
        500,
      );
    }
  })

  .get("/conversations", zv("query", conversationsQuerySchema), async (c) => {
    const userId = c.req.session?.getUserId();
    if (!userId) {
      return c.json(clientErrorResponse("Unauthorized", 401), 401);
    }

    const { page = 1, limit = 10, documentId, search } = c.req.valid("query");

    // Validate pagination parameters
    if (page < 1 || limit < 1 || limit > 100) {
      return c.json(
        clientErrorResponse("Invalid pagination parameters", 400),
        400,
      );
    }

    const result = await c.var.assistantService.getConversations(
      userId,
      page,
      limit,
      documentId,
      search,
    );

    return c.json(
      successResponse(
        {
          conversations: result.conversations,
          pageInfo: result.pageInfo,
        },
        200,
      ),
    );
  })
  // GET /v1/assistant/conversations/:id - Get a specific conversation
  .get("/conversations/:id", async (c) => {
    try {
      const userId = c.req.session?.getUserId();
      if (!userId) {
        return c.json(clientErrorResponse("Unauthorized", 401), 401);
      }

      const conversationId = c.req.param("id");
      const conversation = await c.var.assistantService.getConversation(
        conversationId,
        userId,
      );

      if (!conversation) {
        return c.json(clientErrorResponse("Conversation not found", 404), 404);
      }

      return c.json(successResponse(conversation, 200));
    } catch (error) {
      logException(error, "getConversation");
      return c.json(
        internalServerError("Failed to fetch conversation", 500),
        500,
      );
    }
  })
  // GET /v1/assistant/conversations/:id/messages - Get messages for a conversation
  .get("/conversations/:id/messages", async (c) => {
    try {
      const userId = c.req.session?.getUserId();
      if (!userId) {
        return c.json(clientErrorResponse("Unauthorized", 401), 401);
      }

      const conversationId = c.req.param("id");
      const messages = await c.var.assistantService.getConversationMessages(
        conversationId,
        userId,
      );

      return c.json(successResponse(messages, 200));
    } catch (error) {
      logException(error, "getMessages");
      if (
        error instanceof Error &&
        error.message === "Conversation not found"
      ) {
        return c.json(clientErrorResponse("Conversation not found", 404), 404);
      }
      return c.json(internalServerError("Failed to fetch messages", 500), 500);
    }
  })
  // POST /v1/assistant/conversations/:id/messages - Stream AI response with message persistence
  .post(
    "/conversations/:id/messages",
    zv("json", chatRequestSchema),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId();
        if (!userId) {
          return c.json(clientErrorResponse("Unauthorized", 401), 401);
        }

        const { messages, document, attachmentIds, selectionContext } =
          c.req.valid("json");
        const conversationId = c.req.param("id"); // Use URL parameter instead of request body

        // Append the new message to the previous messages
        const allMessages = messages;

        // Validate and load messages (including the new user message)
        const validatedMessages =
          await c.var.assistantService.validateAndLoadMessages(allMessages);

        const attachmentPrompts =
          await c.var.attachmentService.getAttachmentPrompts(
            attachmentIds,
            userId,
          );

        // Check if system instructions feature is enabled
        const isSystemInstructionsEnabled =
          await c.featureFlags.isSystemInstructionsEnabled();

        // Get user system instructions from Redis only if feature is enabled
        const userSystemInstructions = isSystemInstructionsEnabled
          ? (await c.redis.get(`system_instructions:${userId}`)) || ""
          : "";

        // Stream AI response using the agent
        // The agent now returns a Response directly from createUIMessageStreamResponse
        const result = await c.var.agentService.streamText(
          validatedMessages,
          document,
          attachmentPrompts,
          userSystemInstructions,
          selectionContext,
          async ({ messages }) => {
            try {
              // Save all messages to database
              await c.var.assistantService.saveMessages(
                conversationId,
                userId,
                messages,
              );
            } catch (error) {
              logException(error, "saveMessages");
            }
          },
        );
        // Result is already a Response, return it directly
        return result;
      } catch (error) {
        logException(error, "chatStream");
        if (
          error instanceof Error &&
          error.message === "Conversation not found"
        ) {
          return c.json(
            clientErrorResponse("Conversation not found", 404),
            404,
          );
        }
        return c.json(internalServerError("Failed to process chat", 500), 500);
      }
    },
  )
  // PUT /v1/assistant/conversations/:id/messages/ - Update conversation messages
  .put(
    "/conversations/:id/messages",
    zv("param", saveMessageParamSchema),
    zv("json", saveMessageSchema),
    async (c) => {
      const usedId = c.req.session?.getUserId();
      if (!usedId) {
        return c.json(clientErrorResponse("Unauthorized", 401), 401);
      }
      const { id: conversationId } = c.req.valid("param");
      const { messages } = c.req.valid("json");

      try {
        await c.var.assistantService.saveMessages(
          conversationId,
          usedId,
          messages as UIMessage[],
        );
        return c.json(successResponse(null, 200), 200);
      } catch (error) {
        console.error("Error in saveOrUpdateMessage:", error);
        return c.json(
          internalServerError("Failed to save or update message", 500),
          500,
        );
      }
    },
  )
  // PUT /v1/assistant/conversations/:id/title - Update conversation title
  .put("/conversations/:id/title", zv("json", updateTitleSchema), async (c) => {
    try {
      const userId = c.req.session?.getUserId();
      if (!userId) {
        return c.json(clientErrorResponse("Unauthorized", 401), 401);
      }

      const conversationId = c.req.param("id");
      const { title } = c.req.valid("json");

      const result = await c.var.assistantService.updateConversationTitle(
        conversationId,
        userId,
        title,
      );

      if (result.count === 0) {
        return c.json(clientErrorResponse("Conversation not found", 404), 404);
      }

      return c.json(successResponse({ title }, 200));
    } catch (error) {
      logException(error, "updateConversationTitle");
      return c.json(
        internalServerError("Failed to update conversation title", 500),
        500,
      );
    }
  })
  // DELETE /v1/assistant/conversations/:id - Delete a conversation
  .delete("/conversations/:id", async (c) => {
    try {
      const userId = c.req.session?.getUserId();
      if (!userId) {
        return c.json(clientErrorResponse("Unauthorized", 401), 401);
      }

      const conversationId = c.req.param("id");
      const result = await c.var.assistantService.deleteConversation(
        conversationId,
        userId,
      );

      if (result.count === 0) {
        return c.json(clientErrorResponse("Conversation not found", 404), 404);
      }

      return c.json(successResponse(null, 200));
    } catch (error) {
      logException(error, "deleteConversation");
      return c.json(
        internalServerError("Failed to delete conversation", 500),
        500,
      );
    }
  })
  // Mount prompt suggestions routes
  .route("/prompt-suggestions", promptSuggestionsController);

export default assistantController;
