import { PrismaClient } from "@prisma/client";
import { generateObject } from "ai";
import { z } from "zod";
import { llm } from "@backend/lib/llm";
import { paragraphsToXML } from "@backend/lib/xml";
import PlaybookExecutionService from "./playbook-execution.service";
import ChatAgentService from "@backend/agent/agent.service";
import { DocumentElement } from "@shared/tools/schema";
import { extractDocumentStyles } from "@backend/lib/document-styles";

import {
  PlaybookNotFoundError,
  RuleNotFoundError,
} from "../playbook/playbook.exceptions";
import {
  createRuleSuggestionPrompt,
  generateRuleEnhancementPrompt,
  generateEditPrompt,
  generateRuleEnhancementSystemPrompt,
} from "./playbook-agent.prompt";
import Redis from "ioredis";
import { MAX_FALLBACKS } from "@shared/constants/playbook";

interface ToolCallEdit {
  ruleId: string;
  toolId: string;
  status: string;
}

export class PlaybookAgentService {
  private executionService: PlaybookExecutionService;
  private agentService: ChatAgentService;

  constructor(
    private db: PrismaClient,
    private redis: Redis,
  ) {
    this.executionService = new PlaybookExecutionService(db);
    this.agentService = new ChatAgentService();
  }

  // Delegate execution methods to execution service
  public async startPlaybookExecution(
    playbookId: string,
    ownerId: string,
    docId: string,
    document: any,
    customPrompt?: string,
  ) {
    // First verify the playbook exists and user has access
    const playbook = await this.db.playbook.findFirst({
      where: {
        id: playbookId,
        ownerId,
      },
    });

    if (!playbook) {
      throw new PlaybookNotFoundError();
    }

    // Use execution service
    const executionId = await this.executionService.startPlaybookExecution(
      playbookId,
      docId,
      ownerId,
      document,
      customPrompt,
    );

    // Store document in Redis with execution ID
    await this.storeDocumentInRedis(executionId, document);

    return {
      executionId,
      playbookId,
      docId,
      status: "processing",
      executedAt: new Date().toISOString(),
    };
  }

  public async getExecutionStatus(executionId: string, ownerId: string) {
    const execution = await this.executionService.getExecutionStatus(
      executionId,
      ownerId,
    );

    if (!execution) {
      throw new PlaybookNotFoundError();
    }

    // Get rule titles for display
    const ruleTitles = await this.db.rule.findMany({
      where: {
        id: { in: execution.ruleExecutions.map((re: any) => re.ruleId) },
      },
      select: { id: true, title: true },
    });

    const titleMap = new Map(ruleTitles.map((r) => [r.id, r.title]));

    const ruleExecutions = execution.ruleExecutions.map((ruleExec: any) => ({
      ruleId: ruleExec.ruleId,
      title: titleMap.get(ruleExec.ruleId) || "Unknown Rule",
      matchedPosition: ruleExec.matchedPosition,
      toolCalls: ruleExec.toolCalls,
      status: ruleExec.status,
      reasoning: ruleExec.reasoning,
      executedAt: ruleExec.executedAt.toISOString(),
    }));

    return {
      executionId: execution.id,
      playbookId: execution.playbookId,
      docId: execution.docId,
      status: execution.status,
      totalRules: execution.ruleExecutions.length,
      matchedRules: execution.ruleExecutions.filter(
        (re: any) => re.status !== "no_match",
      ).length,
      executedAt: execution.executedAt.toISOString(),
      ruleExecutions,
    };
  }

  // Get rule for context (needed by controller)
  public async getRule(ruleId: string, playbookId: string, ownerId: string) {
    // First verify the playbook exists and user has access
    const playbook = await this.db.playbook.findFirst({
      where: {
        id: playbookId,
        ownerId,
      },
    });

    if (!playbook) {
      throw new PlaybookNotFoundError();
    }

    const rule = await this.db.rule.findFirst({
      where: {
        id: ruleId,
        playbookId,
      },
    });

    if (!rule) {
      throw new RuleNotFoundError();
    }

    return rule;
  }

  // Get rule suggestions for a specific position
  public async getRuleSuggestions(
    playbookId: string,
    ruleId: string,
    ownerId: string,
    document: any,
    position: string,
  ) {
    // First verify the playbook and rule exist and user has access
    const playbook = await this.db.playbook.findFirst({
      where: {
        id: playbookId,
        ownerId,
      },
    });

    if (!playbook) {
      throw new PlaybookNotFoundError();
    }

    const rule = await this.db.rule.findFirst({
      where: {
        id: ruleId,
        playbookId,
      },
    });

    if (!rule) {
      throw new RuleNotFoundError();
    }

    const paragraphs: DocumentElement[] = document?.paragraphs || [];
    const styles = extractDocumentStyles(paragraphs);
    // Extract document content
    const documentXML = paragraphsToXML(document.paragraphs);

    // Create focused prompt for the specific rule and position
    const prompt = createRuleSuggestionPrompt(
      rule,
      documentXML,
      position,
      styles,
    );

    console.log("prompt ============", prompt);
    // Get LLM suggestions
    const suggestions = await this.analyzeRuleWithLLM(prompt);

    return {
      ruleId: rule.id,
      ruleTitle: rule.title,
      position,
      suggestions,
      documentContext: {
        xml: documentXML,
      },
    };
  }

  // Analyze rule with LLM for suggestions
  private async analyzeRuleWithLLM(prompt: string): Promise<{
    currentMatch: {
      score: number;
      reasoning: string;
    };
    suggestions: Array<{
      text: string;
      reasoning: string;
      confidence: number;
    }>;
    overallAnalysis: string;
  }> {
    try {
      const systemPrompt = `You are an AI assistant that analyzes playbook rules and provides suggestions for improvement.

Your task is to:
1. Analyze how well a rule's current text matches a document
2. Provide specific suggestions for improvement
3. Give detailed reasoning for your suggestions, ensure no ids (paragraph ids, or rule ids or any alphanumeric ids ) are included in the reasoning.
4. Consider document structure and context

${prompt}

Be thorough in your analysis and provide actionable suggestions.`;

      const result = await generateObject({
        model: llm("playbook"),
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: "Provide the rule analysis and suggestions",
          },
        ],
        schema: z.object({
          currentMatch: z.object({
            score: z.number().min(0).max(1),
            reasoning: z.string(),
          }),
          suggestions: z.array(
            z.object({
              text: z.string(),
              reasoning: z.string(),
              confidence: z.number().min(0).max(1),
            }),
          ),
          overallAnalysis: z.string(),
        }),
      });

      return (result as any).object;
    } catch (error) {
      console.error("LLM rule analysis failed:", error);
      return {
        currentMatch: {
          score: 0.0,
          reasoning: "Analysis failed due to LLM error",
        },
        suggestions: [],
        overallAnalysis: "Unable to analyze due to technical error",
      };
    }
  }

  /**
   * Generate a focused prompt for document editing to match a specific rule
   */
  public generateEditPrompt(
    rule: {
      title: string;
      starting: string;
      unacceptable?: string;
      fallbacks?: any;
      exampleLanguage?: {
        starting?: string;
        unacceptable?: string;
      };
    },
    position: string = "starting",
  ): string {
    return generateEditPrompt(rule, position);
  }

  /**
   * Enhance a rule using AI to improve the text quality and clarity
   */
  public async enhanceRule(rule: {
    title: string;
    starting: string;
    unacceptable: string;
    fallbacks?: any;
    reasoning?: string;
  }): Promise<{
    starting: string;
    unacceptable: string;
    fallbacks?: Array<{ text: string; priority: number }>;
    reasoning?: string;
    improvements: string[];
  }> {
    const enhancementPrompt = generateRuleEnhancementPrompt(rule);

    try {
      // Use the AI to enhance the rule
      const result = await this.enhanceRuleWithLLM(enhancementPrompt);

      // Transform fallbacks from string[] to Array<{ text: string, priority: number }> and clamp to MAX_FALLBACKS entries.
      let transformedFallbacks: Array<{ text: string; priority: number }> = [];

      if (rule.fallbacks && rule.fallbacks.length > 0) {
        transformedFallbacks = (result.enhancedRule.fallbacks || [])
          .slice(0, Math.min(rule.fallbacks.length, MAX_FALLBACKS))
          .map((text: string, index: number) => ({
            text,
            priority: index + 1,
          }));
      }

      return {
        starting: result.enhancedRule.starting,
        unacceptable: result.enhancedRule.unacceptable,
        fallbacks: transformedFallbacks,
        reasoning: result.enhancedRule.reasoning,
        improvements: result.improvements,
      };
    } catch (error) {
      console.error("Rule enhancement failed:", error);
      // Return original rule if enhancement fails
      return {
        starting: rule.starting,
        unacceptable: rule.unacceptable,
        fallbacks: rule.fallbacks
          ? Array.isArray(rule.fallbacks)
            ? rule.fallbacks
            : []
          : [],
        reasoning: rule.reasoning,
        improvements: ["Enhancement failed - using original rule text"],
      };
    }
  }

  // Analyze rule with LLM for enhancement
  private async enhanceRuleWithLLM(prompt: string): Promise<{
    enhancedRule: {
      starting: string;
      unacceptable: string;
      fallbacks?: any[];
      reasoning?: string;
    };
    improvements: string[];
  }> {
    try {
      const systemPrompt = generateRuleEnhancementSystemPrompt(prompt);

      const result = await generateObject({
        model: llm("playbook"),
        system: systemPrompt,
        prompt,
        schema: z.object({
          enhancedRule: z.object({
            starting: z
              .string()
              .describe(
                "Enhanced starting position text, without increasing the wordcount and increasing the scope.",
              ),
            unacceptable: z
              .string()
              .describe(
                "Enhanced unacceptable condition text, without increasing the wordcount and increasing the scope.",
              ),
            fallbacks: z
              .array(z.string())
              .max(MAX_FALLBACKS)
              .optional()
              .describe(
                "Enhanced fallback options, without increasing the wordcount and increasing the scope.",
              ),
            reasoning: z
              .string()
              .optional()
              .describe(
                "Enhanced reasoning tex, without increasing the wordcount and increasing the scope",
              ),
          }),
          improvements: z
            .array(z.string())
            .describe("List of specific improvements made"),
        }),
        providerOptions: {
          openrouter: {
            reasoningEffort: "minimal",
          },
          google: {
            reasoningEffort: "minimal",
          },
          anthropic: {
            effort: "low",
          },
        },
      });

      return result.object;
    } catch (error) {
      console.error("Rule enhancement LLM call failed:", error);
      throw new Error("Failed to enhance rule with AI");
    }
  }

  private async storeDocumentInRedis(
    executionId: string,
    document: any,
  ): Promise<void> {
    try {
      const key = `playbook_exec_doc_${executionId}`;
      const documentJson = JSON.stringify(document);

      // Store with 24 hour expiration
      await this.redis.setex(key, 86400, documentJson);
      console.log(`Document stored in Redis with key: ${key}`);
    } catch (error) {
      console.error("Failed to store document in Redis:", error);
      // Don't throw error to avoid breaking the execution flow
    }
  }

  /**
   * Retrieve document from Redis using execution ID
   */
  public async getDocumentFromRedis(executionId: string): Promise<any | null> {
    try {
      const key = `playbook_exec_doc_${executionId}`;
      const documentJson = await this.redis.get(key);

      if (!documentJson) {
        console.log(`No document found in Redis for key: ${key}`);
        return null;
      }

      return JSON.parse(documentJson);
    } catch (error) {
      console.error("Failed to retrieve document from Redis:", error);
      return null;
    }
  }

  /**
   * Store tool calls in RuleExecution collection
   */
  public async storeToolCalls(
    executionId: string,
    ruleId: string,
    toolCalls: unknown[],
  ): Promise<void> {
    try {
      await this.db.ruleExecution.updateMany({
        where: {
          playbookExecutionId: executionId,
          ruleId: ruleId,
        },
        data: {
          toolCalls: toolCalls,
        } as any,
      });
      console.log(
        `Tool calls stored for execution: ${executionId}, rule: ${ruleId}`,
      );
    } catch (error) {
      console.error("Failed to store tool calls:", error);
      // Don't throw error to avoid breaking the flow
    }
  }

  /**
   * Apply edits to rule executions
   */
  public async updateToolCallStatus(
    executionId: string,
    edits: ToolCallEdit[],
  ): Promise<{
    success: boolean;
    message: string;
  }> {
    // Get rule executions for the execution ID
    const ruleExecutions = await this.db.ruleExecution.findMany({
      where: {
        playbookExecutionId: executionId,
      },
      include: {
        playbookExecution: true,
      },
    });

    if (ruleExecutions.length === 0) {
      throw new Error("No rule executions found for this execution");
    }

    // Process each edit
    const results = [];
    for (const edit of edits) {
      const ruleExecution = ruleExecutions.find(
        (re: any) => re.ruleId === edit.ruleId,
      );

      if (!ruleExecution) {
        results.push({
          ruleId: edit.ruleId,
          status: "not_found",
          message: "No rule execution found for this rule",
        });
        continue;
      }

      try {
        // Update rule execution with tool calls status
        const existingToolCalls = (ruleExecution.toolCalls as unknown[]) || [];
        const updatedToolCalls = existingToolCalls.map((toolCall: any) => {
          if (toolCall.toolCallId === edit.toolId) {
            return {
              ...toolCall,
              status: edit.status,
              updatedAt: new Date().toISOString(),
            };
          }
          return toolCall;
        });

        await this.db.ruleExecution.update({
          where: { id: ruleExecution.id },
          data: {
            toolCalls: updatedToolCalls,
          } as any,
        });

        // Update in-memory representation so subsequent edits use the latest state
        (ruleExecution as any).toolCalls = updatedToolCalls;

        results.push({
          ruleId: edit.ruleId,
          status: "success",
          message: `Rule execution updated to ${edit.status}`,
          toolCalls: updatedToolCalls,
        });
      } catch (error) {
        console.error(
          `Failed to update rule execution for rule ${edit.ruleId}:`,
          error,
        );
        results.push({
          ruleId: edit.ruleId,
          status: "error",
          message: "Failed to update rule execution",
        });
      }
    }

    const successfulEdits = results.filter(
      (r) => r.status === "success",
    ).length;
    const failedEdits = results.filter((r) => r.status === "error").length;

    return {
      success: failedEdits === 0,
      message: `Updated ${successfulEdits} tool calls successfully${failedEdits > 0 ? `, ${failedEdits} failed` : ""}`,
    };
  }

  public async getAllRulesForPlaybook(playbookId: string, ownerId: string) {
    // First verify the playbook exists and user has access
    const playbook = await this.db.playbook.findFirst({
      where: {
        id: playbookId,
        ownerId,
      },
    });

    if (!playbook) {
      throw new PlaybookNotFoundError("Playbook not found or access denied");
    }

    // Get all rules for the playbook
    const rules = await this.db.rule.findMany({
      where: {
        playbookId,
      },
      orderBy: {
        order: "asc",
      },
    });

    return rules;
  }

  public async getEligibleRules(executionId: string, ownerId: string) {
    // Get playbook execution with rule executions
    const playbookExecution = await this.db.playbookExecution.findFirst({
      where: {
        id: executionId,
        userId: ownerId,
      },
      include: {
        ruleExecutions: {
          where: {
            matchedPosition: {
              not: "starting",
            },
          },
        },
      },
    });

    if (!playbookExecution) {
      throw new PlaybookNotFoundError(
        "Playbook execution not found or access denied",
      );
    }

    // Get rule IDs from eligible rule executions
    const eligibleRuleIds = playbookExecution.ruleExecutions.map(
      (re) => re.ruleId,
    );

    if (eligibleRuleIds.length === 0) {
      return [];
    }

    // Get all eligible rules
    const rules = await this.db.rule.findMany({
      where: {
        id: { in: eligibleRuleIds },
      },
      orderBy: {
        order: "asc",
      },
    });

    return rules;
  }

  public async suggestAllEditsForRules(
    playbookId: string,
    userId: string,
    rules: any[],
    document: any,
    executionId: string,
  ): Promise<string> {
    // Find existing playbook execution
    const playbookExecution = await this.db.playbookExecution.findFirst({
      where: {
        id: executionId,
        playbookId,
        userId,
      },
    });

    if (!playbookExecution) {
      throw new Error("Playbook execution not found");
    }

    // Start async suggest edits for each rule
    for (const rule of rules) {
      this.suggestEdit(playbookExecution.id, rule, document).catch((error) => {
        console.error(`Error in suggest edit for rule ${rule.title}:`, error);
      });
    }

    return executionId;
  }

  private async suggestEdit(
    playbookExecutionId: string,
    rule: any,
    document: any,
  ) {
    try {
      console.log(`Processing rule: ${rule.title} (${rule.id})`);

      // Generate the edit prompt for this rule (default to starting position for suggestAllEdit)
      const editPrompt = this.generateEditPrompt(
        {
          title: rule.title,
          starting: rule.starting,
          unacceptable: rule.unacceptable,
          fallbacks: rule.fallbacks as any,
          exampleLanguage: rule.exampleLanguage as any,
        },
        "starting", // Default to starting position for suggestAllEdit
      );
      // Use the agent service to generate suggestions for this rule
      const toolCalls = await this.agentService.generateText(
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

      // Log tool calls generation
      console.log(
        `Generated ${toolCalls.length} tool calls for rule: ${rule.title}`,
      );

      // Get existing rule execution to preserve existing tool calls
      const ruleExecution = await this.db.ruleExecution.findFirst({
        where: {
          playbookExecutionId: playbookExecutionId,
          ruleId: rule.id,
        },
      });

      if (ruleExecution) {
        // Update status to in-progress when starting execution
        await this.db.ruleExecution.update({
          where: { id: ruleExecution.id },
          data: {
            suggestEditStatus: "in-progress",
          } as any,
        });

        // Replace tool calls entirely, similar to how storeToolCalls works in the individual suggestEdit endpoint
        // This ensures that when suggesting new edits, we reset suggestions like handleSuggestEdit does
        const newToolCalls = Array.isArray(toolCalls) ? toolCalls : [];
        const updatedToolCalls = newToolCalls;

        await this.db.ruleExecution.update({
          where: { id: ruleExecution.id },
          data: {
            toolCalls: updatedToolCalls,
            suggestEditStatus: "completed",
          } as any,
        });
      }

      console.log(
        `Completed rule: ${rule.title} - Generated ${toolCalls.length} suggestions`,
      );
    } catch (error) {
      console.error(`Error processing rule ${rule.title}:`, error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      // Update suggestEditStatus to failed
      const ruleExecution = await this.db.ruleExecution.findFirst({
        where: {
          playbookExecutionId: playbookExecutionId,
          ruleId: rule.id,
        },
      });

      if (ruleExecution) {
        await this.db.ruleExecution.update({
          where: { id: ruleExecution.id },
          data: {
            suggestEditStatus: "failed",
          } as any,
        });
      }

      // Log failure
      console.log(`Rule failed: ${rule.title} - ${errorMessage}`);
    }
  }

  public async getAllRulesSuggestEditStatus(
    executionId: string,
    playbookId: string,
    ownerId: string,
  ) {
    try {
      // First verify the playbook exists and user has access
      const playbook = await this.db.playbook.findFirst({
        where: {
          id: playbookId,
          ownerId,
        },
      });

      if (!playbook) {
        throw new PlaybookNotFoundError("Playbook not found or access denied");
      }

      // Get all rules for the playbook
      const allRules = await this.getAllRulesForPlaybook(playbookId, ownerId);

      // Get playbook execution with rule executions
      const playbookExecution = await this.db.playbookExecution.findFirst({
        where: {
          id: executionId,
          userId: ownerId,
        },
        include: {
          ruleExecutions: {
            where: {
              matchedPosition: {
                not: "starting",
              },
            },
            include: {
              rule: true,
            },
          },
        },
        orderBy: {
          executedAt: "desc",
        },
      });

      if (!playbookExecution) {
        throw new Error("Playbook execution not found or access denied");
      }

      // Filter rules to only include those with non-starting rule executions
      const eligibleRuleIds = new Set(
        playbookExecution.ruleExecutions.map((re) => re.ruleId.toString()),
      );
      const filteredRules = allRules.filter((rule) =>
        eligibleRuleIds.has(rule.id.toString()),
      );

      // Track rule progress and completion via suggestEditStatus (set when async suggestEdit runs)
      const rulesInProgress = playbookExecution.ruleExecutions.filter(
        (re) => re.suggestEditStatus === "in-progress",
      );
      const statusCompletedRules = playbookExecution.ruleExecutions.filter(
        (re) => re.suggestEditStatus === "completed",
      );

      // Count rules that already have tool calls for the completedRules response field
      const toolCallCompletedRules = playbookExecution.ruleExecutions.filter(
        (re) =>
          re.toolCalls &&
          Array.isArray(re.toolCalls) &&
          re.toolCalls.length > 0,
      );

      const failedRules = playbookExecution.ruleExecutions.filter(
        (re) => re.status === "failed",
      );

      // Determine overall status using suggestEditStatus rather than tool calls directly
      // The filteredRules guard avoids reporting "completed" before any eligible rule exists
      const status =
        statusCompletedRules.length === filteredRules.length &&
        filteredRules.length > 0
          ? "completed" // All rules finished generating suggestions
          : rulesInProgress.length > 0 || statusCompletedRules.length > 0
            ? "in_progress" // Some rules are still being processed
            : "not_started"; // No rules have started yet

      return {
        executionId,
        playbookId,
        status,
        totalRules: filteredRules.length,
        completedRules: toolCallCompletedRules.length,
        failedRules: failedRules.length,
        rules: filteredRules.map((rule) => {
          const ruleExecution = playbookExecution.ruleExecutions.find(
            (re) => re.ruleId === rule.id,
          );
          return {
            ruleId: rule.id,
            ruleTitle: rule.title,
            suggestEditStatus:
              ruleExecution?.suggestEditStatus || "not-started",
            toolCalls:
              ruleExecution?.toolCalls && Array.isArray(ruleExecution.toolCalls)
                ? ruleExecution.toolCalls
                : [],
          };
        }),
        startedAt: playbookExecution.executedAt.toISOString(),
      };
    } catch (error) {
      console.error("Error getting execution status:", error);
      throw error;
    }
  }

  public async getExecutionHistory(
    userId: string,
    documentId: string,
    page: number,
    limit: number,
    search: string,
  ) {
    try {
      const offset = (page - 1) * limit;

      const whereClause: any = {
        userId,
        docId: documentId,
      };

      if (search && search.trim() !== "") {
        whereClause.playbook = {
          title: {
            contains: search,
            mode: "insensitive",
          },
        };
      }

      const totalCount = await this.db.playbookExecution.count({
        where: whereClause,
      });

      const executions = await this.db.playbookExecution.findMany({
        where: whereClause,
        orderBy: {
          executedAt: "desc",
        },
        skip: offset,
        take: limit,
      });

      // Get playbook details separately
      const playbookIds = executions.map((exec) => exec.playbookId);
      const playbooks = await this.db.playbook.findMany({
        where: {
          id: { in: playbookIds },
        },
        select: {
          id: true,
          title: true,
        },
      });

      const playbookMap = new Map(playbooks.map((p) => [p.id, p]));

      const transformedExecutions = executions.map((execution) => {
        const playbook = playbookMap.get(execution.playbookId);
        return {
          executionId: execution.id,
          playbookId: execution.playbookId,
          playbookTitle: playbook?.title || "Unknown Playbook",
          status: execution.status,
          startedAt: execution.executedAt.toISOString(),
          completedAt: execution.executedAt.toISOString(),
        };
      });

      // Calculate pagination info
      const totalPages = Math.ceil(totalCount / limit);
      const hasNextPage = page < totalPages;
      const hasPreviousPage = page > 1;

      return {
        executions: transformedExecutions,
        pageInfo: {
          page,
          limit,
          hasNextPage,
          hasPreviousPage,
          totalCount,
          totalPages,
        },
      };
    } catch (error) {
      console.error("Error getting execution history:", error);
      throw error;
    }
  }

  /**
   * Delete a playbook execution and its related resources
   */
  public async deleteExecution(executionId: string, ownerId: string) {
    try {
      // Confirm the execution belongs to the requesting user before touching data
      const execution = await this.db.playbookExecution.findFirst({
        where: {
          id: executionId,
          userId: ownerId,
        },
        select: {
          id: true,
        },
      });

      if (!execution) {
        return { deleted: false };
      }

      // Clean up dependent rule executions first to avoid dangling references
      await this.db.ruleExecution.deleteMany({
        where: {
          playbookExecutionId: executionId,
        },
      });

      await this.db.playbookExecution.delete({
        where: {
          id: executionId,
        },
      });

      // Remove any cached document tied to this execution
      await this.deleteDocumentFromRedis(executionId);

      return {
        deleted: true,
      };
    } catch (error) {
      console.error("Failed to delete playbook execution:", error);
      throw error;
    }
  }

  /**
   * Delete a document from Redis using execution ID
   */
  private async deleteDocumentFromRedis(executionId: string): Promise<void> {
    try {
      const key = `playbook_exec_doc_${executionId}`;
      // Fire-and-forget cache eviction; failures should not block API success
      await this.redis.del(key);
    } catch (error) {
      console.error("Failed to delete document from Redis:", error);
    }
  }
}

export default PlaybookAgentService;
