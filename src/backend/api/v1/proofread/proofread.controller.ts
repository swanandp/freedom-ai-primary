import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { Dependency } from "@backend/lib/dependency";
import { PrismaClient } from "@prisma/client";
import { ProofreadService } from "./proofread.service";
import { ProofreadExecutionService } from "./proofread-execution.service";
import {
  proofreadCategoryQuerySchema,
  proofreadRuleQuerySchema,
} from "./proofread.validation";
import {
  successResponse,
  clientErrorResponse,
  internalServerError,
} from "@shared/responses";
import { logException } from "@backend/lib/logger";
import { verifySession } from "@backend/lib/supertokens";
import { z } from "zod";

type ProofreadContext = {
  Variables: {
    proofreadService: ProofreadService;
    proofreadExecutionService: ProofreadExecutionService;
  };
  db: PrismaClient;
};

const proofreadController = new Hono<ProofreadContext>()
  .use(verifySession())
  .use(
    new Dependency((c) => new ProofreadService(c.db)).middleware(
      "proofreadService",
    ),
  )
  .use(
    new Dependency((c) => new ProofreadExecutionService(c.db)).middleware(
      "proofreadExecutionService",
    ),
  )

  // ProofreadCategory endpoints
  // GET /proofread/categories - Get all categories
  .get(
    "/categories",
    zValidator("query", proofreadCategoryQuerySchema),
    async (c) => {
      try {
        const filters = c.req.valid("query");
        const result = await c.var.proofreadService.getCategories(filters);

        return c.json(successResponse(result, 200));
      } catch (error) {
        logException(error, "fetchProofreadCategories");
        return c.json(
          internalServerError("Failed to fetch proofread categories", 500),
          500,
        );
      }
    },
  )

  // GET /proofread/categories/{id} - Get category by ID
  .get("/categories/:id", async (c) => {
    try {
      const id = c.req.param("id");
      const category = await c.var.proofreadService.getCategoryById(id);

      if (!category) {
        return c.json(clientErrorResponse("Category not found", 404), 404);
      }

      return c.json(successResponse(category, 200));
    } catch (error) {
      logException(error, "fetchProofreadCategory");
      return c.json(
        internalServerError("Failed to fetch proofread category", 500),
        500,
      );
    }
  })

  // ProofreadRule endpoints
  // GET /proofread/rules - Get all rules
  .get("/rules", zValidator("query", proofreadRuleQuerySchema), async (c) => {
    try {
      const filters = c.req.valid("query");
      const result = await c.var.proofreadService.getRules(filters);

      return c.json(successResponse(result, 200));
    } catch (error) {
      logException(error, "fetchProofreadRules");
      return c.json(
        internalServerError("Failed to fetch proofread rules", 500),
        500,
      );
    }
  })

  // GET /proofread/rules/{id} - Get rule by ID
  .get("/rules/:id", async (c) => {
    try {
      const id = c.req.param("id");
      const rule = await c.var.proofreadService.getRuleById(id);

      if (!rule) {
        return c.json(clientErrorResponse("Rule not found", 400), 404);
      }

      return c.json(successResponse(rule, 200));
    } catch (error) {
      logException(error, "fetchProofreadRule");
      return c.json(
        internalServerError("Failed to fetch proofread rule", 500),
        500,
      );
    }
  })

  // GET /proofread/categories/{categoryId}/rules - Get rules by category
  .get("/categories/:categoryId/rules", async (c) => {
    try {
      const categoryId = c.req.param("categoryId");
      const rules = await c.var.proofreadService.getRulesByCategory(categoryId);

      return c.json(successResponse(rules, 200));
    } catch (error) {
      logException(error, "fetchRulesByCategory");
      return c.json(
        internalServerError("Failed to fetch rules by category", 500),
        500,
      );
    }
  })

  // ProofreadExecution endpoints
  // POST /proofread/execute - Execute all rules across all categories
  .post(
    "/execute",
    zValidator(
      "json",
      z.object({
        documentId: z.string().min(1, "Document ID is required"),
        document: z.any().optional(),
        categoryFilter: z.array(z.string()).optional(),
      }),
    ),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId();
        if (!userId) {
          return c.json(clientErrorResponse("Unauthorized", 401), 401);
        }

        const { documentId, document, categoryFilter } = c.req.valid("json");

        // Create new proofread run
        const run = await c.var.proofreadExecutionService.createRun(
          document,
          userId,
          documentId,
          categoryFilter,
        );

        // Start execution (async)
        c.var.proofreadExecutionService
          .startExecution(run.executionId, document)
          .catch((error) => {
            logException(error, "startProofreadExecution");
          });

        return c.json(
          successResponse(
            {
              executionId: run.executionId,
              status: "started",
              totalRules: run.totalRules,
              message: "Proofread execution started for all categories",
            },
            200,
          ),
          202,
        );
      } catch (error) {
        logException(error, "executeAllProofread");
        return c.json(
          internalServerError("Failed to start proofread execution", 500),
          500,
        );
      }
    },
  )

  // GET /proofread/execute/{executionId} - Get execution status
  .get(
    "/execute/:executionId",
    zValidator(
      "query",
      z.object({
        documentId: z.string().min(1, "Document ID is required"),
      }),
    ),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId();
        if (!userId) {
          return c.json(clientErrorResponse("Unauthorized", 401), 401);
        }

        const executionId = c.req.param("executionId");
        const { documentId } = c.req.valid("query");

        let result;
        if (executionId === "latest") {
          // Get latest run details for all categories filtered by documentId and userId
          result =
            await c.var.proofreadExecutionService.getLatestRunDetailsForAllCategories(
              documentId,
              userId,
            );
        } else {
          // Get specific execution details filtered by documentId
          result = await c.var.proofreadExecutionService.getRunDetails(
            executionId,
            documentId,
          );
        }

        return c.json(successResponse(result, 200));
      } catch (error) {
        logException(error, "getProofreadExecutionStatus");
        return c.json(
          internalServerError("Failed to get execution status", 500),
          500,
        );
      }
    },
  )

  // Tool execution status endpoints
  // POST /proofread/update-tool-status - Update tool execution status
  .post(
    "/tool-status",
    zValidator(
      "json",
      z.object({
        ruleExecutionId: z.string().min(1, "Rule execution ID is required"),
        ruleId: z.string().min(1, "Rule ID is required"),
        toolCallId: z.string().min(1, "Tool call ID is required"),
        status: z.enum(["pending", "executing", "completed", "failed"]),
        error: z.string().optional(),
      }),
    ),
    async (c) => {
      try {
        const { ruleExecutionId, ruleId, toolCallId, status, error } =
          c.req.valid("json");

        const result =
          await c.var.proofreadExecutionService.updateToolExecutionStatus(
            ruleExecutionId,
            ruleId,
            toolCallId,
            status,
            error,
          );

        return c.json(successResponse(result, 200));
      } catch (error) {
        logException(error, "updateToolStatus");
        return c.json(
          internalServerError("Failed to update tool execution status", 500),
          500,
        );
      }
    },
  );

export default proofreadController;
