import { PrismaClient } from "@prisma/client";
import { logException } from "@backend/lib/logger";

export class ProofreadModel {
  constructor(private db: PrismaClient) {}

  // ===== PROOFREAD EXECUTION METHODS =====

  /**
   * Create a new proofread run
   */
  async createRun(data: {
    userId: string;
    documentId: string;
    totalRules: number;
  }) {
    try {
      return await (this.db as any).proofreadExecution.create({
        data: {
          userId: data.userId,
          documentId: data.documentId,
          totalRules: data.totalRules,
          status: "pending",
        },
      });
    } catch (error) {
      logException(error, "createProofreadRun");
      throw new Error("Failed to create proofread run");
    }
  }

  /**
   * Get proofread run by ID with full relations
   */
  async getRunById(runId: string) {
    try {
      return await (this.db as any).proofreadExecution.findUnique({
        where: { id: runId },
      });
    } catch (error) {
      logException(error, "getProofreadRunById");
      throw new Error("Failed to get proofread run");
    }
  }

  /**
   * Update proofread run status
   */
  async updateRunStatus(runId: string, status: string, completedAt?: Date) {
    try {
      const updateData: any = { status };

      if (completedAt) {
        updateData.completedAt = completedAt;
      }

      return await (this.db as any).proofreadExecution.update({
        where: { id: runId },
        data: updateData,
      });
    } catch (error) {
      logException(error, "updateProofreadRunStatus");
      throw new Error("Failed to update proofread run status");
    }
  }

  /**
   * Get all categories with their rules
   */
  async getAllCategoriesWithRules() {
    try {
      const categories = await this.db.proofreadCategory.findMany({
        where: { active: true },
        include: {
          rules: {
            select: {
              id: true,
              title: true,
              prompt: true,
              categoryId: true,
              description: true,
              suggestEdit: true,
            },
          },
        },
      });

      // Handle null suggestEdit values by defaulting to false
      return categories.map((category) => ({
        ...category,
        rules: category.rules.map((rule) => ({
          ...rule,
          suggestEdit: rule.suggestEdit ?? false,
        })),
      }));
    } catch (error) {
      logException(error, "getAllCategoriesWithRules");
      throw new Error("Failed to get categories with rules");
    }
  }

  /**
   * Create category runs for a proofread run
   */
  async createCategoryRuns(runId: string, categoryIds: string[]) {
    try {
      return await Promise.all(
        categoryIds.map((categoryId) =>
          (this.db as any).proofreadCategoryRun.create({
            data: {
              executionId: runId,
              categoryId,
              status: "pending",
            },
          }),
        ),
      );
    } catch (error) {
      logException(error, "createCategoryRuns");
      throw new Error("Failed to create category runs");
    }
  }

  /**
   * Create category executions for a proofread run
   */
  async createCategoryExecutions(
    runId: string,
    categoryIds: string[],
    documentId: string,
    userId: string,
  ) {
    try {
      return await Promise.all(
        categoryIds.map((categoryId) =>
          (this.db as any).proofreadCategoryExecution.create({
            data: {
              executionId: runId,
              categoryId,
              documentId,
              userId,
              status: "pending",
            },
          }),
        ),
      );
    } catch (error) {
      logException(error, "createCategoryExecutions");
      throw new Error("Failed to create category executions");
    }
  }

  /**
   * Create rule runs for a proofread run
   */
  async createRuleRuns(
    runId: string,
    ruleIds: string[],
    categoryExecutionId: string,
    documentId: string,
  ) {
    try {
      return await Promise.all(
        ruleIds.map((ruleId) =>
          (this.db as any).proofreadRuleExecution.create({
            data: {
              executionId: runId,
              categoryExecutionId,
              ruleId,
              documentId,
              status: "pending",
            },
          }),
        ),
      );
    } catch (error) {
      logException(error, "createRuleRuns");
      throw new Error("Failed to create rule runs");
    }
  }

  /**
   * Get a single category by ID
   */
  async getCategoryById(categoryId: string) {
    try {
      return await this.db.proofreadCategory.findUnique({
        where: { id: categoryId },
        select: {
          id: true,
          title: true,
        },
      });
    } catch (error) {
      logException(error, "getCategoryById");
      throw new Error("Failed to get category by ID");
    }
  }

  // ===== PROOFREAD RULE RUN METHODS =====

  /**
   * Create rule runs for a category (now using runId)
   */
  async createRuleRunsForCategory(runId: string, ruleIds: string[]) {
    try {
      return await Promise.all(
        ruleIds.map((ruleId) =>
          (this.db as any).proofreadRuleExecution.create({
            data: {
              ruleId,
              executionId: runId,
              status: "pending",
            },
          }),
        ),
      );
    } catch (error) {
      logException(error, "createRuleRunsForCategory");
      throw new Error("Failed to create rule runs for category");
    }
  }

  /**
   * Get rule runs by category run ID
   */
  async getRuleRunsByCategoryRun(runId: string) {
    try {
      return await (this.db as any).proofreadRuleExecution.findMany({
        where: { executionId: runId },
        include: {
          rule: true,
        },
      });
    } catch (error) {
      logException(error, "getRuleRunsByCategoryRun");
      throw new Error("Failed to get rule runs by category run");
    }
  }

  /**
   * Get rule runs by run ID
   */
  async getRuleRunsByRunId(
    runId: string,
    categoryExecutionId?: string,
    documentId?: string,
  ) {
    try {
      const whereClause: any = { executionId: runId };
      if (categoryExecutionId) {
        whereClause.categoryExecutionId = categoryExecutionId;
      }
      if (documentId) {
        whereClause.documentId = documentId;
      }

      return await (this.db as any).proofreadRuleExecution.findMany({
        where: whereClause,
        include: {
          rule: {
            select: {
              id: true,
              title: true,
              description: true,
              slug: true,
              categoryId: true,
            },
          },
        },
      });
    } catch (error) {
      logException(error, "getRuleRunsByRunId");
      throw new Error("Failed to get rule runs by run ID");
    }
  }

  /**
   * Get rule run by ID
   */
  async getRuleRunById(ruleRunId: string) {
    try {
      return await this.db.proofreadRuleExecution.findUnique({
        where: { id: ruleRunId },
        include: { rule: true },
      });
    } catch (error) {
      logException(error, "getRuleRunById");
      throw new Error("Failed to get rule run");
    }
  }

  /**
   * Update rule run status
   */
  async updateRuleRunStatus(
    ruleRunId: string,
    status: string,
    completedAt?: Date,
    result?: any,
    error?: string,
  ) {
    try {
      const updateData: any = { status };

      if (completedAt) {
        updateData.completedAt = completedAt;
      }

      if (result) {
        updateData.result = result;
      }

      if (error) {
        updateData.error = error;
      }

      return await this.db.proofreadRuleExecution.update({
        where: { id: ruleRunId },
        data: updateData,
      });
    } catch (error) {
      logException(error, "updateRuleRunStatus");
      throw new Error("Failed to update rule run status");
    }
  }

  /**
   * Update rule run with tools
   */
  async updateRuleRunTools(ruleRunId: string, tools: any) {
    try {
      return await this.db.proofreadRuleExecution.update({
        where: { id: ruleRunId },
        data: {
          tools: tools,
        },
      });
    } catch (error) {
      logException(error, "updateRuleRunTools");
      throw new Error("Failed to update rule run tools");
    }
  }

  /**
   * Get rule runs by status
   */
  async getRuleRunsByStatus(runId: string, status: string) {
    try {
      return await (this.db as any).proofreadRuleExecution.findMany({
        where: {
          executionId: runId,
          status,
        },
        include: {
          rule: true,
        },
      });
    } catch (error) {
      logException(error, "getRuleRunsByStatus");
      throw new Error("Failed to get rule runs by status");
    }
  }

  /**
   * Update multiple rule runs
   */
  async updateMultipleRuleRuns(
    ruleRunIds: string[],
    status: string,
    completedAt?: Date,
    error?: string,
  ) {
    try {
      const updateData: any = { status };

      if (completedAt) {
        updateData.completedAt = completedAt;
      }

      if (error) {
        updateData.error = error;
      }

      return await this.db.proofreadRuleExecution.updateMany({
        where: {
          id: { in: ruleRunIds },
        },
        data: updateData,
      });
    } catch (error) {
      logException(error, "updateMultipleRuleRuns");
      throw new Error("Failed to update multiple rule runs");
    }
  }

  /**
   * Get rule run for tool execution status
   */
  async getRuleRunForToolStatus(ruleRunId: string, ruleId: string) {
    try {
      return await (this.db as any).proofreadRuleExecution.findFirst({
        where: {
          id: ruleRunId,
          ruleId,
        },
        select: {
          id: true,
          result: true,
          status: true,
        },
      });
    } catch (error) {
      logException(error, "getRuleRunForToolStatus");
      throw new Error("Failed to get rule run for tool status");
    }
  }

  /**
   * Update rule run tools array
   */
  async updateRuleRunToolsArray(ruleRunId: string, tools: any[]) {
    try {
      // Get the current result to preserve other fields
      const currentRuleRun = await this.db.proofreadRuleExecution.findUnique({
        where: { id: ruleRunId },
        select: { result: true },
      });

      const currentResult = (currentRuleRun?.result as any) || {};

      return await this.db.proofreadRuleExecution.update({
        where: { id: ruleRunId },
        data: {
          result: {
            ...currentResult,
            toolsUsed: tools,
          },
        },
      });
    } catch (error) {
      logException(error, "updateRuleRunToolsArray");
      throw new Error("Failed to update rule run tools array");
    }
  }

  /**
   * Get category execution by run ID and category ID
   */
  async getCategoryExecutionByRunAndCategory(
    runId: string,
    categoryId: string,
    documentId: string,
    userId: string,
  ) {
    try {
      return await (this.db as any).proofreadCategoryExecution.findFirst({
        where: {
          executionId: runId,
          categoryId: categoryId,
          documentId: documentId,
          userId: userId,
        },
      });
    } catch (error) {
      logException(error, "getCategoryExecutionByRunAndCategory");
      throw new Error("Failed to get category execution by run and category");
    }
  }

  /**
   * Get latest category execution by category ID
   */
  async getLatestCategoryExecutionByCategory(
    categoryId: string,
    documentId: string,
    userId: string,
  ) {
    try {
      return await (this.db as any).proofreadCategoryExecution.findFirst({
        where: {
          categoryId: categoryId,
          documentId: documentId,
          userId: userId,
        },
        orderBy: {
          createdAt: "desc",
        },
      });
    } catch (error) {
      logException(error, "getLatestCategoryExecutionByCategory");
      throw new Error("Failed to get latest category execution by category");
    }
  }

  /**
   * Get latest category execution by category ID and document ID
   */
  async getLatestCategoryExecutionByCategoryAndDocument(
    categoryId: string,
    documentId: string,
    userId: string,
  ) {
    try {
      return await (this.db as any).proofreadCategoryExecution.findFirst({
        where: {
          categoryId: categoryId,
          documentId: documentId,
          userId: userId,
        },
        orderBy: {
          createdAt: "desc",
        },
      });
    } catch (error) {
      logException(error, "getLatestCategoryExecutionByCategoryAndDocument");
      throw new Error(
        "Failed to get latest category execution by category and document",
      );
    }
  }
}
