import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { Dependency } from "@backend/lib/dependency";
import PlaybookService from "./playbook.service";
import AuthService from "@backend/api/v1/auth/auth.service";
import ChatAgentService from "@backend/agent/agent.service";

import {
  createPlaybookSchema,
  updatePlaybookSchema,
  playbookQuerySchema,
  createRuleSchema,
  updateRuleSchema,
  ruleQuerySchema,
} from "./playbook.validation";
import {
  PlaybookNotFoundError,
  RuleNotFoundError,
} from "./playbook.exceptions";
import {
  successResponse,
  clientErrorResponse,
  internalServerError,
} from "@shared/responses";
import { logException } from "@backend/lib/logger";
import { PrismaClient } from "@prisma/client";
import { verifySession } from "@backend/lib/supertokens";
import { Fallback } from "@/shared/types/playbook";

type PlaybookContext = {
  Variables: {
    playbookService: PlaybookService;
    authService: AuthService;
    agentService: ChatAgentService;
  };
  db: PrismaClient;
};

const playbookController = new Hono<PlaybookContext>()
  .use(verifySession())
  .use(
    new Dependency((c) => new PlaybookService(c.db)).middleware(
      "playbookService",
    ),
  )
  .use(new Dependency((c) => new AuthService(c.db)).middleware("authService"))
  .use(new Dependency(() => new ChatAgentService()).middleware("agentService"))
  // GET /playbooks - List playbooks with filtering, pagination, and search
  .get("/", zValidator("query", playbookQuerySchema), async (c) => {
    try {
      console.log("getPlaybooks === ");
      const userId = c.req.session?.getUserId()!;

      const query = c.req.valid("query");

      // Get user's organization from membership
      const user = await c.var.authService.getUserWithOrganization(userId);

      if (!user || !user.memberships.length) {
        return c.json(
          clientErrorResponse("User not found or no active organization", 404),
          404,
        );
      }

      const organizationId = user.memberships?.[0]?.organization?.id;

      if (!organizationId) {
        return c.json(
          clientErrorResponse("User has no active organization", 404),
          404,
        );
      }

      const result = await c.var.playbookService.getPlaybooks(
        user.id,
        organizationId,
        query,
      );

      return c.json(successResponse(result, 200), 200);
    } catch (error) {
      logException(error, "getPlaybooks");
      return c.json(
        internalServerError("Failed to retrieve playbooks", 500),
        500,
      );
    }
  })
  // POST /playbooks - Create a new playbook
  .post("/", zValidator("json", createPlaybookSchema), async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;

      const data = c.req.valid("json");

      // Get user's organization from membership
      const user = await c.var.authService.getUserWithOrganization(userId);

      if (!user || !user.memberships.length) {
        return c.json(
          clientErrorResponse("User not found or no active organization", 404),
          404,
        );
      }

      const organizationId = user.memberships?.[0]?.organization?.id;

      if (!organizationId) {
        return c.json(
          clientErrorResponse("User has no active organization", 404),
          404,
        );
      }

      const playbook = await c.var.playbookService.createPlaybook({
        title: data.title,
        description: data.description,
        ownerId: user.id,
        organizationId,
      });

      const response = {
        playbookId: playbook.id,
        title: playbook.title,
        description: playbook.description,
        visibility: playbook.visibility,
        ownership: "owner",
        ruleCount: 0,
        createdAt: playbook.createdAt.toISOString(),
        updatedAt: playbook.updatedAt.toISOString(),
      };

      return c.json(successResponse(response, 201), 201);
    } catch (error) {
      logException(error, "createPlaybook");
      return c.json(internalServerError("Failed to create playbook", 500), 500);
    }
  })
  // PATCH /playbooks/{playbookId} - Update playbook
  .patch(
    "/:playbookId",
    zValidator("json", updatePlaybookSchema),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId()!;

        // Get user's internal ID from database
        const user = await c.var.authService.getUserById(userId);

        if (!user) {
          return c.json(clientErrorResponse("User not found", 404), 404);
        }

        const playbookId = c.req.param("playbookId");
        const data = c.req.valid("json");

        const updatedPlaybook = await c.var.playbookService.updatePlaybook(
          playbookId,
          user.id,
          {
            title: data.title,
            description: data.description,
            visibility: data.visibility,
          },
        );

        if (!updatedPlaybook) {
          return c.json(
            clientErrorResponse("Playbook not found or access denied", 404),
            404,
          );
        }

        const response = {
          playbookId: updatedPlaybook.id,
          title: updatedPlaybook.title,
          description: updatedPlaybook.description,
          visibility: updatedPlaybook.visibility,
          updatedAt: updatedPlaybook.updatedAt.toISOString(),
        };

        return c.json(successResponse(response, 200), 200);
      } catch (error) {
        logException(error, "updatePlaybook");
        return c.json(
          internalServerError("Failed to update playbook", 500),
          500,
        );
      }
    },
  )
  // DELETE /playbooks/{playbookId} - Delete playbook
  .delete("/:playbookId", async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;

      // Get user's internal ID from database
      const user = await c.var.authService.getUserById(userId);

      if (!user) {
        return c.json(clientErrorResponse("User not found", 404), 404);
      }

      const playbookId = c.req.param("playbookId");

      const result = await c.var.playbookService.deletePlaybook(
        playbookId,
        user.id,
      );

      if (result.count === 0) {
        return c.json(
          clientErrorResponse("Playbook not found or access denied", 404),
          404,
        );
      }

      const response = {
        playbookId,
        deleted: true,
        mode: "hard",
        deletedAt: new Date().toISOString(),
      };

      return c.json(successResponse(response, 200), 200);
    } catch (error) {
      logException(error, "deletePlaybook");
      if (error instanceof PlaybookNotFoundError) {
        return c.json(clientErrorResponse(error.message, 404), 404);
      }
      return c.json(internalServerError("Failed to delete playbook", 500), 500);
    }
  })
  // GET /playbooks/{playbookId}/rules - Get rules for a playbook
  .get(
    "/:playbookId/rules",
    zValidator("query", ruleQuerySchema),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId()!;

        // Get user's internal ID from database
        const user = await c.var.authService.getUserById(userId);

        if (!user) {
          return c.json(clientErrorResponse("User not found", 404), 404);
        }

        const playbookId = c.req.param("playbookId");
        const query = c.req.valid("query");

        const result = await c.var.playbookService.getRules(
          playbookId,
          user.id,
          query,
        );

        return c.json(successResponse(result, 200), 200);
      } catch (error) {
        logException(error, "getRules");
        return c.json(
          internalServerError("Failed to retrieve rules", 500),
          500,
        );
      }
    },
  )
  // POST /playbooks/{playbookId}/rules - Create a new rule
  .post(
    "/:playbookId/rules",
    zValidator("json", createRuleSchema),
    async (c) => {
      try {
        const playbookId = c.req.param("playbookId");
        const data = c.req.valid("json");

        const rule = await c.var.playbookService.createRule(playbookId, data);

        const response = {
          ruleId: rule.id,
          order: rule.order,
          title: rule.title,
          starting: rule.starting,
          unacceptable: rule.unacceptable,
          fallbacks: rule.fallbacks as unknown as Fallback[],
          exampleLanguage: rule.exampleLanguage as {
            starting?: string;
            unacceptable?: string;
          },
          reasoning: rule.reasoning,
          createdAt: rule.createdAt.toISOString(),
          updatedAt: rule.updatedAt.toISOString(),
        };

        return c.json(successResponse(response, 201), 201);
      } catch (error) {
        logException(error, "createRule");
        if (error instanceof PlaybookNotFoundError) {
          return c.json(clientErrorResponse(error.message, 404), 404);
        }
        return c.json(internalServerError("Failed to create rule", 500), 500);
      }
    },
  )
  // PATCH /playbooks/{playbookId}/rules/{ruleId} - Update a rule
  .patch(
    "/:playbookId/rules/:ruleId",
    zValidator("json", updateRuleSchema),
    async (c) => {
      try {
        const userId = c.req.session?.getUserId()!;

        // Get user's internal ID from database
        const user = await c.var.authService.getUserById(userId);

        if (!user) {
          return c.json(clientErrorResponse("User not found", 404), 404);
        }

        const playbookId = c.req.param("playbookId");
        const ruleId = c.req.param("ruleId");
        const data = c.req.valid("json");

        const updatedRule = await c.var.playbookService.updateRule(
          ruleId,
          playbookId,
          user.id,
          data,
        );

        if (!updatedRule) {
          return c.json(
            clientErrorResponse("Rule not found or access denied", 404),
            404,
          );
        }

        const response = {
          ruleId: updatedRule.id,
          order: updatedRule.order,
          title: updatedRule.title,
          starting: updatedRule.starting,
          unacceptable: updatedRule.unacceptable,
          fallbacks: updatedRule.fallbacks as unknown as Fallback[],
          exampleLanguage: updatedRule.exampleLanguage as {
            starting?: string;
            unacceptable?: string;
          },
          reasoning: updatedRule.reasoning,
          createdAt: updatedRule.createdAt.toISOString(),
          updatedAt: updatedRule.updatedAt.toISOString(),
        };

        return c.json(successResponse(response, 200), 200);
      } catch (error) {
        logException(error, "updateRule");
        if (
          error instanceof PlaybookNotFoundError ||
          error instanceof RuleNotFoundError
        ) {
          return c.json(clientErrorResponse(error.message, 404), 404);
        }
        return c.json(internalServerError("Failed to update rule", 500), 500);
      }
    },
  )
  // DELETE /playbooks/{playbookId}/rules/{ruleId} - Delete a rule
  .delete("/:playbookId/rules/:ruleId", async (c) => {
    try {
      const userId = c.req.session?.getUserId()!;

      // Get user's internal ID from database
      const user = await c.var.authService.getUserById(userId);

      if (!user) {
        return c.json(clientErrorResponse("User not found", 404), 404);
      }

      const playbookId = c.req.param("playbookId");
      const ruleId = c.req.param("ruleId");

      const result = await c.var.playbookService.deleteRule(
        ruleId,
        playbookId,
        user.id,
      );

      if (result.count === 0) {
        return c.json(
          clientErrorResponse("Rule not found or access denied", 404),
          404,
        );
      }

      const response = {
        ruleId,
        deleted: true,
        deletedAt: new Date().toISOString(),
      };

      return c.json(successResponse(response, 200), 200);
    } catch (error) {
      logException(error, "deleteRule");
      if (
        error instanceof PlaybookNotFoundError ||
        error instanceof RuleNotFoundError
      ) {
        return c.json(clientErrorResponse(error.message, 404), 404);
      }
      return c.json(internalServerError("Failed to delete rule", 500), 500);
    }
  });

export default playbookController;
