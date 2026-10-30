import { PrismaClient } from "@prisma/client";
import { paragraphsToXML } from "@backend/lib/xml";
import { ProofreadModel } from "./proofread.model";
import { ProofreadPromptService } from "./proofread.prompt";
import { DocumentElement } from "@shared/tools/schema";
import { extractDocumentStyles } from "@backend/lib/document-styles";

export interface ProofreadExecutionResult {
  executionId: string;
  status: string;
  totalRules: number;
  completedRules: number;
  failedRules: number;
  totalIssues: number; // Count of tools as issues
  progress: number; // percentage
  categories: Array<{
    categoryId: string;
    categoryTitle: string;
    status: string;
    totalRules: number;
    completedRules: number;
    failedRules: number;
  }>;
  startedAt: string;
  completedAt?: string;
}

export interface ProofreadRuleResult {
  ruleId: string;
  ruleTitle: string;
  status: "completed" | "failed";
  changes: Array<{
    id: string;
    type: "error" | "suggestion" | "correction";
    description: string;
    originalText?: string;
    correctedText?: string;
    paragraphId?: string;
    citation: {
      tool: string;
      parameters: Record<string, any>;
      comment: string;
    };
    timestamp: string;
  }>;
  toolsUsed: Array<{
    toolName: string;
    parameters: Record<string, any>;
    toolCallId: string;
    timestamp: string;
    status: "success" | "failed";
    output?: string;
  }>;
  findings: string[];
  suggestions: string[];
}

export class ProofreadExecutionService {
  private model: ProofreadModel;
  private promptService: ProofreadPromptService;

  constructor(db: PrismaClient) {
    this.model = new ProofreadModel(db);
    this.promptService = new ProofreadPromptService();
  }

  // Analyze proofread with LLM
  // Process proofread analysis with LLM
  private async executeProofread(
    runId: string,
    rules: {
      id: string;
      title: string;
      description: string;
      prompt: string;
      suggestEdit: boolean;
    }[],
    document: any,
    categories?: any[],
    categoryExecutionId?: string,
  ) {
    try {
      // Extract document text
      const documentXML = paragraphsToXML(document.paragraphs);

      // Extract unique styles from document paragraphs
      const paragraphs: DocumentElement[] = document?.paragraphs || [];
      const styles = extractDocumentStyles(paragraphs);

      // console.log("rules ============", rules);
      // Create analysis prompt
      const prompt = this.promptService.createProofreadAnalysisPrompt(
        rules,
        categories,
        styles,
      );
      console.log("prompt ============", prompt);
      // Analyze with LLM
      const analysisResult = await this.promptService.analyzeProofreadWithLLM(
        prompt,
        documentXML,
        document,
        styles,
      );
      console.log(
        "analysis result ===========================================>",
        analysisResult,
      );

      const toolsUsed = analysisResult.toolsUsed || [];
      const parsedResult = analysisResult.parsedResult;

      // console.log("parsedResult ============", parsedResult);

      // Get rule IDs from the current execution
      const currentRuleIds = rules.map((rule) => rule.id);

      // Update rule runs for only the current execution's rules
      const ruleRuns = await this.model.getRuleRunsByRunId(
        runId,
        categoryExecutionId,
      );
      const currentRuleRuns = ruleRuns.filter((ruleRun: any) =>
        currentRuleIds.includes(ruleRun.ruleId),
      );

      for (const ruleRun of currentRuleRuns) {
        // Find errors for this specific rule from parsed result
        let ruleErrors = [];
        if (parsedResult && parsedResult.ruleAnalyses) {
          const analysis = parsedResult.ruleAnalyses.find(
            (analysis: any) => analysis.ruleId === ruleRun.ruleId,
          );
          ruleErrors = analysis?.errors || [];
        } else {
          console.warn("No parsed result available for rule:", ruleRun.ruleId);
        }

        // Filter tools by rule ID - only include tools for this specific rule
        const ruleTools = toolsUsed.filter(
          (tool: any) => tool.ruleId === ruleRun.ruleId,
        );

        await this.model.updateRuleRunStatus(
          ruleRun.id,
          "completed",
          new Date(),
          {
            toolsUsed: ruleTools,
            errors: ruleErrors,
            processedAt: new Date().toISOString(),
          },
        );
      }

      // Check if all rule runs for this runId are completed
      const allRuleRuns = await this.model.getRuleRunsByRunId(runId);
      const allCompleted = allRuleRuns.every(
        (ruleRun: any) => ruleRun.status === "completed",
      );

      // Only update run status to completed if all rule runs are completed
      if (allCompleted) {
        await this.model.updateRunStatus(runId, "completed", new Date());
      }
    } catch (error) {
      console.error("LLM proofread analysis failed:", error);
      // Mark all pending rule runs as failed
      const pendingRuleRuns = await this.model.getRuleRunsByStatus(
        runId,
        "pending",
      );
      const ruleRunIds = pendingRuleRuns.map((rr: any) => rr.id);

      await this.model.updateMultipleRuleRuns(
        ruleRunIds,
        "failed",
        new Date(),
        error instanceof Error ? error.message : "LLM analysis failed",
      );

      // Update the main proofread run status to failed
      await this.model.updateRunStatus(runId, "failed", new Date());
    }
  }

  /**
   * Update the status of a specific tool execution within a rule run
   */
  async updateToolExecutionStatus(
    ruleExecutionId: string,
    ruleId: string,
    toolCallId: string,
    status: "pending" | "executing" | "completed" | "failed",
    error?: string,
  ) {
    try {
      // Find the rule run
      const ruleRun = await this.model.getRuleRunForToolStatus(
        ruleExecutionId,
        ruleId,
      );

      if (!ruleRun) {
        throw new Error("Rule run not found");
      }

      // Get current tools array from result.toolsUsed
      const currentTools = (ruleRun.result?.toolsUsed as any[]) || [];

      // Find and update the specific tool
      const updatedTools = currentTools.map((tool: any) => {
        if (tool.toolCallId === toolCallId) {
          return {
            ...tool,
            status,
            executedAt:
              status === "completed"
                ? new Date().toISOString()
                : tool.executedAt,
            error: error || tool.error,
          };
        }
        return tool;
      });

      // Update the rule run with the new tools array
      await this.model.updateRuleRunToolsArray(ruleRun.id, updatedTools);

      return {
        success: true,
        message: `Tool ${toolCallId} status updated to ${status}`,
      };
    } catch (error) {
      console.error("Error updating tool execution status:", error);
      throw new Error(
        `Failed to update tool execution status: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  // ===== PROOFREAD RUN METHODS =====

  /**
   * Create a new proofread run for all categories
   */
  async createRun(
    document: any,
    userId: string,
    documentId: string,
    categoryFilter?: string[],
  ) {
    try {
      // Get all categories with their rules
      let categories = await this.model.getAllCategoriesWithRules();

      // Filter categories if categoryFilter is provided
      if (categoryFilter && categoryFilter.length > 0) {
        categories = categories.filter((category) =>
          categoryFilter.includes(category.id),
        );
      }

      // Calculate total rules across filtered categories
      const totalRules = categories.reduce(
        (sum, category) => sum + category.rules.length,
        0,
      );

      // Create the main run
      const run = await this.model.createRun({
        userId: userId,
        documentId: documentId,
        totalRules,
      });

      // Create category executions for filtered categories
      const categoryIds = categories.map((category) => category.id);
      const categoryExecutions = await this.model.createCategoryExecutions(
        run.id,
        categoryIds,
        documentId,
        userId,
      );

      // Create a map of categoryId to categoryExecutionId for easy lookup
      const categoryExecutionMap = new Map();
      categoryExecutions.forEach((catExec) => {
        categoryExecutionMap.set(catExec.categoryId, catExec.id);
      });

      // Create rule runs for each category with category execution ID
      const ruleRuns = [];
      for (const category of categories) {
        const categoryExecutionId = categoryExecutionMap.get(category.id);
        const ruleIds = category.rules.map((rule) => rule.id);
        const categoryRuleRuns = await this.model.createRuleRuns(
          run.id,
          ruleIds,
          categoryExecutionId,
          documentId,
        );
        ruleRuns.push(...categoryRuleRuns);
      }

      // async process proofread with LLM for each rule in parallel
      const rulePromises = categories.flatMap((category) => {
        const categoryExecutionId = categoryExecutionMap.get(category.id);
        return category.rules.map((rule) => {
          const ruleData = {
            id: rule.id,
            title: rule.title,
            description: rule.description,
            prompt: rule.prompt,
            suggestEdit: rule.suggestEdit,
          };

          // This runs each rule individually in parallel
          // Always pass category, since category prompt helpers are needed for analysis
          return this.executeProofread(
            run.id,
            [ruleData],
            document,
            [category],
            categoryExecutionId,
          );
        });
      });

      // Execute all rules in parallel
      Promise.all(rulePromises).catch((error) => {
        console.error("Error processing rules:", error);
      });

      // // async process proofread with LLM for each category in parallel
      // const categoryPromises = categories.map((category) => {
      //   const categoryRules = category.rules.map((rule) => ({
      //     id: rule.id,
      //     title: rule.title,
      //     description: rule.description,
      //     prompt: rule.prompt,
      //     suggestEdit: rule.suggestEdit,
      //   }));

      //   // This runs one category rules together in parallel
      //   // To change agent to run each rule in parallel, just change the categoryRules list to [rule]
      //   // Always pass category, since category prompt helpers are needed for analysis
      //   return this.executeProofread(run.id, categoryRules, document, [
      //     category,
      //   ]);
      // });

      // // Execute all categories in parallel
      // Promise.all(categoryPromises).catch((error) => {
      //   console.error("Error processing categories:", error);
      // });

      return {
        executionId: run.id,
        status: run.status,
        totalRules,
        ruleRuns: ruleRuns.map((ruleRun) => ({
          ruleRunId: ruleRun.id,
          ruleId: ruleRun.ruleId,
        })),
      };
    } catch (error) {
      console.error("Error creating proofread run:", error);
      throw new Error("Failed to create proofread run");
    }
  }

  /**
   * Get the status of a proofread run
   */
  async getRunDetails(
    runId: string,
    documentId: string,
  ): Promise<ProofreadExecutionResult> {
    try {
      const run = await this.model.getRunById(runId);

      if (!run) {
        throw new Error("Proofread run not found");
      }

      // Get all rule runs for this run filtered by documentId
      const ruleRuns = await this.model.getRuleRunsByRunId(
        runId,
        undefined,
        documentId,
      );

      // Group rule runs by category
      const categoryMap = new Map();

      for (const ruleRun of ruleRuns) {
        const categoryId = ruleRun.rule.categoryId;

        if (!categoryMap.has(categoryId)) {
          // Fetch category details for this categoryId
          const category = await this.model.getCategoryById(categoryId);
          // Get category execution ID for this category
          const categoryExecution =
            await this.model.getCategoryExecutionByRunAndCategory(
              runId,
              categoryId,
              documentId,
              run.userId,
            );
          categoryMap.set(categoryId, {
            categoryId,
            categoryExecutionId: categoryExecution?.id,
            categoryTitle: category?.title,
            totalRules: 0,
            completedRules: 0,
            failedRules: 0,
            status: "pending",
            results: [],
          });
        }

        const categoryData = categoryMap.get(categoryId);
        categoryData.totalRules++;

        if (ruleRun.status === "completed") {
          categoryData.completedRules++;
        } else if (ruleRun.status === "failed") {
          categoryData.failedRules++;
        }

        // Add rule run result to category results
        categoryData.results.push({
          ruleId: ruleRun.rule.id,
          ruleTitle: ruleRun.rule.title,
          ruleSlug: ruleRun.rule.slug,
          suggestedEdit: ruleRun.rule?.suggestedEdit,
          ruleRunId: ruleRun.id,
          status: ruleRun.status,
          result: ruleRun.result,
          error: ruleRun.error,
          startedAt: ruleRun.startedAt.toISOString(),
          completedAt: ruleRun.completedAt?.toISOString(),
        });

        // Update category status
        if (categoryData.completedRules > 0 || categoryData.failedRules > 0) {
          categoryData.status =
            categoryData.completedRules === categoryData.totalRules
              ? "completed"
              : "running";
        }
      }

      const categories = Array.from(categoryMap.values());

      // Calculate overall progress based on results
      const totalCompleted = ruleRuns.filter(
        (rr: any) => rr.status === "completed",
      ).length;
      const totalFailed = ruleRuns.filter(
        (rr: any) => rr.status === "failed",
      ).length;
      const totalRules = ruleRuns.length;
      const progress =
        totalRules > 0 ? Math.round((totalCompleted / totalRules) * 100) : 0;

      // Count total toolsUsed (issues) across all rule runs
      const totalTools = ruleRuns.reduce((count: number, ruleRun: any) => {
        const toolsUsed = ruleRun.toolsUsed || [];
        return count + toolsUsed.length;
      }, 0);

      return {
        executionId: run.id,
        status: run.status,
        totalRules: totalRules,
        completedRules: totalCompleted,
        failedRules: totalFailed,
        totalIssues: totalTools, // Count of tools as issues
        progress,
        categories,
        startedAt: run.startedAt.toISOString(),
        completedAt: run.completedAt?.toISOString(),
      };
    } catch (error) {
      console.error("Error getting proofread run status:", error);
      throw new Error("Failed to get proofread run status");
    }
  }

  /**
   * Update run status and progress
   */
  async updateRunStatus(runId: string, status: string) {
    try {
      const completedAt =
        status === "completed" || status === "failed" ? new Date() : undefined;

      await this.model.updateRunStatus(runId, status, completedAt);
    } catch (error) {
      console.error("Error updating proofread run status:", error);
      throw new Error("Failed to update proofread run status");
    }
  }

  /**
   * Start execution of all rules across all categories
   */
  async startExecution(runId: string, _document: any) {
    try {
      // Update run status to running
      await this.updateRunStatus(runId, "running");

      // Get all rules across all categories
      const run = await this.model.getRunById(runId);

      if (!run) {
        throw new Error("Proofread run not found");
      }

      // Get existing rule runs for this run
      const ruleRuns = await this.model.getRuleRunsByRunId(runId);

      return {
        runId,
        status: "running",
        totalRules: ruleRuns.length,
        message: "Proofread execution started",
      };
    } catch (error) {
      console.error("Error starting proofread execution:", error);
      throw new Error("Failed to start proofread execution");
    }
  }

  /**
   * Get latest run details for all categories
   */
  async getLatestRunDetailsForAllCategories(
    documentId: string,
    userId: string,
  ): Promise<ProofreadExecutionResult> {
    try {
      // Get all categories
      const categories = await this.model.getAllCategoriesWithRules();

      // Get latest category executions for each category
      const categoryExecutions = [];
      let totalRules = 0;
      let completedRules = 0;
      let failedRules = 0;

      for (const category of categories) {
        // Get latest category execution for this category and document
        const latestCategoryExecution =
          await this.model.getLatestCategoryExecutionByCategoryAndDocument(
            category.id,
            documentId,
            userId,
          );

        if (latestCategoryExecution) {
          // Get rule runs for this category execution
          const ruleRuns = await this.model.getRuleRunsByRunId(
            latestCategoryExecution.executionId,
            latestCategoryExecution.id,
            documentId,
          );

          const categoryCompletedRules = ruleRuns.filter(
            (rr: any) => rr.status === "completed",
          ).length;
          const categoryFailedRules = ruleRuns.filter(
            (rr: any) => rr.status === "failed",
          ).length;
          const categoryTotalRules = ruleRuns.length;

          categoryExecutions.push({
            categoryId: category.id,
            categoryExecutionId: latestCategoryExecution.id,
            categoryTitle: category.title,
            categorySlug: category.slug,
            totalRules: categoryTotalRules,
            completedRules: categoryCompletedRules,
            failedRules: categoryFailedRules,
            status: latestCategoryExecution.status,
            results: ruleRuns.map((rr: any) => ({
              ruleId: rr.ruleId,
              ruleTitle: rr.rule.title,
              ruleSlug: rr.rule.slug,
              status: rr.status,
              result: rr.result,
              tools: rr.tools,
              error: rr.error,
            })),
          });

          totalRules += categoryTotalRules;
          completedRules += categoryCompletedRules;
          failedRules += categoryFailedRules;
        }
      }

      const progress =
        totalRules > 0 ? Math.round((completedRules / totalRules) * 100) : 0;

      // Count total toolsUsed (issues) across all categories
      const totalIssues = categoryExecutions.reduce(
        (count: number, category: any) => {
          const categoryTools = category.results.reduce(
            (catCount: number, result: any) => {
              const toolsUsed = result.toolsUsed || [];
              return catCount + toolsUsed.length;
            },
            0,
          );
          return count + categoryTools;
        },
        0,
      );

      return {
        executionId: "latest",
        status: "completed", // Assuming latest runs are completed
        totalRules,
        completedRules,
        failedRules,
        totalIssues, // Count of tools as issues
        progress,
        categories: categoryExecutions,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error(
        "Error getting latest run details for all categories:",
        error,
      );
      throw new Error("Failed to get latest run details for all categories");
    }
  }
}
