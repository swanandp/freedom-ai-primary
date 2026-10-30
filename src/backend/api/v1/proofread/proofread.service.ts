import { PrismaClient } from "@prisma/client";

export interface ProofreadCategoryFilters {
  q?: string;
  limit?: number;
  offset?: number;
  sortBy?: "createdAt" | "updatedAt" | "title";
  sortOrder?: "asc" | "desc";
}

export interface ProofreadRuleFilters {
  q?: string;
  categoryId?: string;
  limit?: number;
  offset?: number;
  sortBy?: "createdAt" | "updatedAt" | "title";
  sortOrder?: "asc" | "desc";
}

export class ProofreadService {
  constructor(private db: PrismaClient) {}

  public async getCategories(filters: ProofreadCategoryFilters = {}) {
    const {
      q,
      limit = 10,
      offset = 0,
      sortBy = "createdAt",
      sortOrder = "asc",
    } = filters;

    const where = q
      ? {
          active: true,
          OR: [
            { title: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : { active: true };
    // : { };

    const [categories, total] = await Promise.all([
      this.db.proofreadCategory.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { [sortBy]: sortOrder },
        include: {
          rules: {
            select: {
              id: true,
              title: true,
              description: true,
            },
          },
        },
      }),
      this.db.proofreadCategory.count({ where }),
    ]);

    return {
      categories,
      total,
      limit,
      offset,
    };
  }

  public async getCategoryById(id: string) {
    return await this.db.proofreadCategory.findUnique({
      where: { id },
      include: {
        rules: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  }

  public async getRules(filters: ProofreadRuleFilters = {}) {
    const {
      q,
      categoryId,
      limit = 10,
      offset = 0,
      sortBy = "createdAt",
      sortOrder = "asc",
    } = filters;

    const where: any = {};

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" as const } },
        { description: { contains: q, mode: "insensitive" as const } },
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    const [rules, total] = await Promise.all([
      this.db.proofreadRule.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { [sortBy]: sortOrder },
        select: {
          id: true,
          title: true,
          description: true,
          prompt: true,
          suggestEdit: true,
          categoryId: true,
          createdAt: true,
          updatedAt: true,
          category: {
            select: {
              id: true,
              title: true,
              description: true,
            },
          },
        },
      }),
      this.db.proofreadRule.count({ where }),
    ]);

    return {
      rules,
      total,
      limit,
      offset,
    };
  }

  public async getRuleById(id: string) {
    return await this.db.proofreadRule.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        prompt: true,
        suggestEdit: true,
        categoryId: true,
        createdAt: true,
        updatedAt: true,
        category: {
          select: {
            id: true,
            title: true,
            description: true,
            promptHelper: true,
          },
        },
      },
    });
  }

  // Get rules by category
  public async getRulesByCategory(categoryId: string) {
    return await this.db.proofreadRule.findMany({
      where: { categoryId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        description: true,
        prompt: true,
        suggestEdit: true,
        categoryId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }
}
