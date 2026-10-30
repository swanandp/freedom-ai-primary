import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { Dependency } from "@backend/lib/dependency";
import PlaybookAgentService from "./playbook-agent.service";
import AuthService from "../auth/auth.service";
import ChatAgentService from "@backend/agent/agent.service";
import {
  PlaybookNotFoundError,
  RuleNotFoundError,
} from "../playbook/playbook.exceptions";
import {
  successResponse,
  clientErrorResponse,
  internalServerError,
} from "@shared/responses";
import { logException } from "@backend/lib/logger";
import { PrismaClient } from "@prisma/client";
import { verifySession } from "@backend/lib/supertokens";
import type { Fallback, RuleEnhancementMode } from "@shared/types/playbook";

type PlaybookAgentContext = {
  Variables: {
    playbookAgentService: PlaybookAgentService;
    authService: AuthService;
    agentService: ChatAgentService;
  };
  db: PrismaClient;
};

// Validation schema for apply edits request
const applyEditsSchema = z.object({
  edits: z.array(
    z.object({
      ruleId: z.string(),
      toolId: z.string(),
      status: z.string(),
    }),
  ),
});

const executionHistoryQuerySchema = z.object({
  documentId: z.string().min(1, "Document ID is required"),
  page: z
    .string()
    .optional()
    .transform((val) => parseInt(val || "1")),
  limit: z
    .string()
    .optional()
    .transform((val) => parseInt(val || "10")),
  search: z.string().optional().default(""),
});

// Validation schema for suggest all edits request
const suggestAllEditsSchema = z.object({
  executionId: z.string().min(1, "executionId is required"),
});

// Validation schema for enhance rule request (unified for both add and edit modes)
const enhanceRuleSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("edit" satisfies RuleEnhancementMode),
    ruleId: z.string().min(1),
    title: z.string().min(1),
    starting: z.string().min(1),
    unacceptable: z.string().optional(),
    fallbacks: z
      .array(
        z.object({
          text: z.string(),
          exampleLanguage: z.string().optional(),
          priority: z.number(),
        }),
      )
      .optional(),
    reasoning: z.string().optional(),
  }),
  z.object({
    mode: z.literal("add" satisfies RuleEnhancementMode),
    title: z.string().min(1),
    starting: z.string().min(1),
    unacceptable: z.string().optional(),
    fallbacks: z
      .array(
        z.object({
          text: z.string(),
          exampleLanguage: z.string().optional(),
          priority: z.number(),
        }),
      )
      .optional(),
    reasoning: z.string().optional(),
  }),
]);

const playbookAgentController = new Hono<PlaybookAgentContext>()
  .use(verifySession())
  .use(
    new Dependency((c) => new PlaybookAgentService(c.db, c.redis)).middleware(
      "playbookAgentService",
    ),
  )
  .use(new Dependency((c) => new AuthService(c.db)).middleware("authService"))
  .use(new Dependency(() => new ChatAgentService()).middleware("agentService"))
  // POST /playbooks/{playbookId}/execute - Start async playbook execution
  .post("/:playbookId/execute", async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;
      const playbookId = c.req.param("playbookId");
      const body = await c.req.json();

      const user = await c.var.authService.getUserById(userId);

      if (!user) {
        return c.json(clientErrorResponse("User not found", 404), 404);
      }

      const result = await c.var.playbookAgentService.startPlaybookExecution(
        playbookId,
        user.id,
        body.docId,
        body.document,
        body.prompt,
      );

      return c.json(successResponse(result, 200), 200);
    } catch (error) {
      logException(error, "startPlaybookExecution");
      if (error instanceof PlaybookNotFoundError) {
        return c.json(clientErrorResponse(error.message, 404), 404);
      }
      return c.json(
        internalServerError("Failed to start playbook execution", 500),
        500,
      );
    }
  })
  // GET /playbooks/{playbookId}/execution/{executionId} - Get execution status
  .get("/:playbookId/execution/:executionId", async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;
      const executionId = c.req.param("executionId");

      const user = await c.var.authService.getUserById(userId);

      if (!user) {
        return c.json(clientErrorResponse("User not found", 404), 404);
      }

      const result = await c.var.playbookAgentService.getExecutionStatus(
        executionId,
        user.id,
      );

      return c.json(successResponse(result, 200), 200);
    } catch (error) {
      logException(error, "getExecutionStatus");
      if (error instanceof PlaybookNotFoundError) {
        return c.json(clientErrorResponse(error.message, 404), 404);
      }
      return c.json(
        internalServerError("Failed to get execution status", 500),
        500,
      );
    }
  })
  // POST /playbooks/{playbookId}/rules/{ruleId}/suggest - Get rule position suggestions
  .post("/:playbookId/rules/:ruleId/suggest", async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;
      const playbookId = c.req.param("playbookId");
      const ruleId = c.req.param("ruleId");
      const body = await c.req.json();

      const user = await c.var.authService.getUserById(userId);

      if (!user) {
        return c.json(clientErrorResponse("User not found", 404), 404);
      }

      const result = await c.var.playbookAgentService.getRuleSuggestions(
        playbookId,
        ruleId,
        user.id,
        body.document,
        body.position,
      );

      return c.json(successResponse(result, 200), 200);
    } catch (error) {
      logException(error, "getRuleSuggestions");
      if (
        error instanceof PlaybookNotFoundError ||
        error instanceof RuleNotFoundError
      ) {
        return c.json(clientErrorResponse(error.message, 404), 404);
      }
      return c.json(
        internalServerError("Failed to get rule suggestions", 500),
        500,
      );
    }
  })
  // POST /playbooks/{playbookId}/rules/{ruleId}/suggestEdit - Get AI-powered edit suggestions
  .post("/:playbookId/rules/:ruleId/suggestEdit", async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;
      const playbookId = c.req.param("playbookId");
      const ruleId = c.req.param("ruleId");
      const body = await c.req.json();
      const { position, executionId } = body;

      const user = await c.var.authService.getUserById(userId);

      if (!user) {
        return c.json(clientErrorResponse("User not found", 404), 404);
      }

      // Get the rule details for context
      const rule = await c.var.playbookAgentService.getRule(
        ruleId,
        playbookId,
        user.id,
      );
      if (!rule) {
        return c.json(
          clientErrorResponse("Rule not found or access denied", 404),
          404,
        );
      }

      // Get document from Redis if executionId is provided, otherwise use provided document
      let document = body.document;
      if (executionId) {
        const cachedDocument =
          await c.var.playbookAgentService.getDocumentFromRedis(executionId);
        if (cachedDocument) {
          document = cachedDocument;
          console.log(
            `Using document from Redis for execution: ${executionId}`,
          );
        } else {
          const error = new Error(
            `No cached document found for execution: ${executionId}`,
          );
          logException(error, "suggestEdit - missing cached document");
          return c.json(
            clientErrorResponse(
              `No cached document found for execution: ${executionId}`,
              400,
            ),
            400,
          );
        }
      }

      // Generate the edit prompt using the service for the specific position
      const editPrompt = c.var.playbookAgentService.generateEditPrompt(
        {
          title: rule.title,
          starting: rule.starting,
          unacceptable: rule.unacceptable,
          fallbacks: rule.fallbacks as any,
        },
        position || "starting",
      );

      // Use the agent service to generate suggestions
      const toolCalls = await c.var.agentService.generateText(
        [
          {
            role: "user",
            content: editPrompt,
          },
        ] as any,
        document,
        undefined, // attachmentPrompts
        undefined, // userSystemInstructions
        undefined, // selectionContext
      );

      // Store tool calls in TaskExecution collection if executionId is provided
      if (executionId) {
        await c.var.playbookAgentService.storeToolCalls(
          executionId,
          rule.id,
          toolCalls,
        );
      }

      const response = {
        ruleId: rule.id,
        ruleTitle: rule.title,
        position: position || "all",
        suggestions: toolCalls,
        documentContext: body.document ? "Provided" : "Not provided",
        generatedAt: new Date().toISOString(),
      };

      return c.json(successResponse(response, 200), 200);
    } catch (error) {
      logException(error, "suggestEdit");
      if (
        error instanceof PlaybookNotFoundError ||
        error instanceof RuleNotFoundError
      ) {
        return c.json(clientErrorResponse(error.message, 404), 404);
      }
      return c.json(
        internalServerError("Failed to generate edit suggestions", 500),
        500,
      );
    }
  })
  // POST /playbooks/{playbookId}/suggestAllEdit - Get AI-powered edit suggestions for all rules (async)
  .post(
    "/:playbookId/suggestAllEdit",
    zValidator("json", suggestAllEditsSchema),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId()!;
        const playbookId = c.req.param("playbookId");
        const body = c.req.valid("json");
        const { executionId } = body;

        // executionId is required
        if (!executionId) {
          return c.json(
            clientErrorResponse("executionId is required", 400),
            400,
          );
        }

        const user = await c.var.authService.getUserById(userId);

        if (!user) {
          return c.json(clientErrorResponse("User not found", 404), 404);
        }

        // Get eligible rules (excluding those with starting position)
        const rules = await c.var.playbookAgentService.getEligibleRules(
          executionId,
          user.id,
        );

        if (!rules || rules.length === 0) {
          return c.json(
            clientErrorResponse("No rules found for this playbook", 404),
            404,
          );
        }

        // Get document from Redis using executionId
        const cachedDocument =
          await c.var.playbookAgentService.getDocumentFromRedis(executionId);
        if (cachedDocument) {
          console.log(
            `Using document from Redis for execution: ${executionId}`,
          );
        } else {
          return c.json(
            clientErrorResponse(
              `No cached document found for execution: ${executionId}`,
              400,
            ),
            400,
          );
        }

        // Start suggest edit flow for all rules (fire and forget)
        c.var.playbookAgentService
          .suggestAllEditsForRules(
            playbookId,
            user.id,
            rules,
            cachedDocument,
            executionId,
          )
          .catch((error) => {
            console.error("Error in suggest all edits for rules:", error);
          });

        const response = {
          executionId,
          playbookId,
          totalRules: rules.length,
        };

        return c.json(successResponse(response, 200), 200);
      } catch (error) {
        logException(error, "suggestAllEdit");
        if (
          error instanceof PlaybookNotFoundError ||
          error instanceof RuleNotFoundError
        ) {
          return c.json(clientErrorResponse(error.message, 404), 404);
        }
        return c.json(
          internalServerError("Failed to start all rules execution", 500),
          500,
        );
      }
    },
  )
  // GET /playbooks/{playbookId}/suggestAllEdit/status/{executionId} - Get status of all rules execution
  .get("/:playbookId/suggestAllEdit/status/:executionId", async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;
      const playbookId = c.req.param("playbookId");
      const executionId = c.req.param("executionId");

      const user = await c.var.authService.getUserById(userId);

      if (!user) {
        return c.json(clientErrorResponse("User not found", 404), 404);
      }

      // Get execution status from Redis
      const status =
        await c.var.playbookAgentService.getAllRulesSuggestEditStatus(
          executionId,
          playbookId,
          user.id,
        );

      if (!status) {
        return c.json(
          clientErrorResponse("Execution not found or access denied", 404),
          404,
        );
      }

      return c.json(successResponse(status, 200), 200);
    } catch (error) {
      logException(error, "getAllRulesExecutionStatus");
      return c.json(
        internalServerError("Failed to get execution status", 500),
        500,
      );
    }
  })
  // POST /playbooks/{playbookId}/rules/enhance - Enhance rule text using AI (unified for add and edit modes)
  .post(
    "/:playbookId/rules/enhance",
    zValidator("json", enhanceRuleSchema),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId()!;
        const playbookId = c.req.param("playbookId");
        const body = await c.req.valid("json");

        const user = await c.var.authService.getUserById(userId);

        if (!user) {
          return c.json(clientErrorResponse("User not found", 404), 404);
        }

        let mode: RuleEnhancementMode;
        let title: string;
        let starting: string;
        let unacceptable: string;
        let fallbacks: any[];
        let reasoning: string | undefined;
        let ruleId: string | undefined;

        if (body.mode === "edit") {
          mode = "edit";
          ruleId = body.ruleId;

          // Verify rule exists and user has access (for validation)
          const rule = await c.var.playbookAgentService.getRule(
            ruleId,
            playbookId,
            user.id,
          );

          if (!rule) {
            return c.json(
              clientErrorResponse("Rule not found or access denied", 404),
              404,
            );
          }

          // Use the provided form data directly
          title = body.title;
          starting = body.starting;
          unacceptable = body.unacceptable ?? "";
          fallbacks = (body.fallbacks as Fallback[] | undefined) ?? [];
          reasoning = body.reasoning ?? undefined;
        } else {
          // Add mode: verify playbook access
          mode = "add";
          // Verify playbook exists and user has access
          const playbook = await c.db.playbook.findFirst({
            where: {
              id: playbookId,
              ownerId: user.id,
            },
          });

          if (!playbook) {
            return c.json(
              clientErrorResponse("Playbook not found or access denied", 404),
              404,
            );
          }

          title = body.title;
          starting = body.starting;
          unacceptable = body.unacceptable ?? "";
          fallbacks = body.fallbacks ?? [];
          reasoning = body.reasoning ?? undefined;
        }

        // Validate that rule has minimum required fields
        if (!starting || !title) {
          return c.json(
            clientErrorResponse(
              "Rule must have both title and starting position to be enhanced",
              400,
            ),
            400,
          );
        }

        // Generate enhanced rule using AI
        const enhancedRule = await c.var.playbookAgentService.enhanceRule({
          title,
          starting,
          unacceptable,
          fallbacks,
          reasoning,
        });

        // Conditionally delete properties from enhancedRule based on body
        if (!body.unacceptable) {
          delete (enhancedRule as any).unacceptable;
        }

        // Only include fallbacks if body.fallbacks[0] exists, and only send enhancedRule.fallbacks[0]
        if (!body.fallbacks || !body.fallbacks[0]) {
          delete enhancedRule.fallbacks;
        }

        const response = {
          mode,
          ruleId,
          ruleTitle: title,
          originalRule: {
            starting,
            unacceptable,
            fallbacks,
          },
          enhancedRule: enhancedRule,
          enhancedAt: new Date().toISOString(),
        };

        return c.json(successResponse(response, 200), 200);
      } catch (error) {
        logException(error, "enhanceRuleUnified");
        if (
          error instanceof PlaybookNotFoundError ||
          error instanceof RuleNotFoundError
        ) {
          return c.json(clientErrorResponse(error.message, 404), 404);
        }
        return c.json(internalServerError("Failed to enhance rule", 500), 500);
      }
    },
  )
  // POST /playbooks/{playbookId}/executions/{executionId}/applyEdits - Apply edits to a document based on playbook execution
  .post(
    "/:playbookId/executions/:executionId/applyEdits",
    zValidator("json", applyEditsSchema),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId()!;
        const executionId = c.req.param("executionId");
        const { edits } = c.req.valid("json");

        const user = await c.var.authService.getUserById(userId);

        if (!user) {
          return c.json(clientErrorResponse("User not found", 404), 404);
        }

        // Use service to apply edits
        const response = await c.var.playbookAgentService.updateToolCallStatus(
          executionId,
          edits,
        );

        return c.json(successResponse(response, 200), 200);
      } catch (error) {
        logException(error, "updateToolCallStatus");
        return c.json(
          internalServerError("Failed to update tool call status", 500),
          500,
        );
      }
    },
  )
  // GET /playbooks/executions - Get paginated execution history with search
  .get(
    "/executions",
    zValidator("query", executionHistoryQuerySchema),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId()!;
        const { documentId, page, limit, search } = c.req.valid("query");

        const user = await c.var.authService.getUserById(userId);

        if (!user) {
          return c.json(clientErrorResponse("User not found", 404), 404);
        }

        const result = await c.var.playbookAgentService.getExecutionHistory(
          user.id,
          documentId,
          page,
          limit,
          search,
        );

        return c.json(successResponse(result, 200), 200);
      } catch (error) {
        logException(error, "getExecutionHistory");
        return c.json(
          internalServerError("Failed to get execution history", 500),
          500,
        );
      }
    },
  )
  // DELETE /playbooks/executions/{executionId} - Delete a playbook execution
  .delete("/executions/:executionId", async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;

      // Ensure the authenticated session maps to a stored user record
      const user = await c.var.authService.getUserById(userId);

      if (!user) {
        return c.json(clientErrorResponse("User not found", 404), 404);
      }

      const executionId = c.req.param("executionId");

      const result = await c.var.playbookAgentService.deleteExecution(
        executionId,
        user.id,
      );

      if (!result.deleted) {
        return c.json(
          clientErrorResponse("Playbook execution not found", 404),
          404,
        );
      }

      const response = {
        executionId,
        deleted: true,
        deletedAt: new Date().toISOString(),
      };

      return c.json(successResponse(response, 200), 200);
    } catch (error) {
      logException(error, "deletePlaybookExecution");
      return c.json(
        internalServerError("Failed to delete playbook execution", 500),
        500,
      );
    }
  });

export default playbookAgentController;
