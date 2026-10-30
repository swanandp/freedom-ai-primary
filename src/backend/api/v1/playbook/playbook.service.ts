import { PrismaClient } from "@prisma/client";
import {
  PlaybookFilter,
  PlaybookVisibility,
  Fallback,
} from "@shared/types/playbook";
import {
  PlaybookNotFoundError,
  RuleNotFoundError,
} from "./playbook.exceptions";

export interface CreatePlaybookData {
  title: string;
  description?: string;
  visibility?: PlaybookVisibility;
  ownerId: string;
  organizationId: string;
}

export interface UpdatePlaybookData {
  title?: string;
  description?: string;
  visibility?: PlaybookVisibility;
}

export interface CreateRuleData {
  title: string;
  starting: string;
  unacceptable?: string;
  fallbacks?: Fallback[];
  exampleLanguage?: {
    starting?: string;
    unacceptable?: string;
  };
  reasoning?: string;
  order?: number;
}

export interface UpdateRuleData {
  title?: string;
  starting?: string;
  unacceptable?: string;
  fallbacks?: Fallback[];
  exampleLanguage?: {
    starting?: string;
    unacceptable?: string;
  };
  reasoning?: string;
  order?: number;
}

export interface PlaybookFilters {
  filter?: PlaybookFilter;
  q?: string;
  limit?: number;
  offset?: number;
  sortBy?: "createdAt" | "updatedAt" | "title";
  sortOrder?: "asc" | "desc";
}

export interface RuleFilters {
  limit?: number;
  offset?: number;
  q?: string;
  sortBy?: "createdAt" | "order" | "title";
  sortOrder?: "asc" | "desc";
}

class PlaybookService {
  constructor(private db: PrismaClient) {}

  // Playbook CRUD operations
  public async createPlaybook(data: CreatePlaybookData) {
    if (!data.organizationId) {
      throw new Error("Organization ID is required");
    }

    return await this.db.playbook.create({
      data: {
        title: data.title,
        description: data.description,
        visibility: data.visibility || "private",
        ownerId: data.ownerId,
        organizationId: data.organizationId,
      },
    });
  }

  public async getPlaybooks(
    ownerId: string,
    organizationId: string,
    filters: PlaybookFilters = {},
  ) {
    if (!organizationId) {
      throw new Error("Organization ID is required");
    }
    const {
      filter = "all",
      q,
      limit = 10,
      offset = 0,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = filters;

    const where: any = {
      organizationId,
    };

    if (filter === "private") {
      where.ownerId = ownerId;
      where.visibility = "private";
    } else if (filter === "shared") {
      where.ownerId = ownerId;
      where.visibility = "shared";
    } else if (filter === "all") {
      // org filter already applied
    }

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const [playbooks, total] = await Promise.all([
      this.db.playbook.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: offset,
        take: limit,
        include: {
          _count: {
            select: { rules: true },
          },
        },
      }),
      this.db.playbook.count({ where }),
    ]);

    // Transform the data to match the API spec
    const items = playbooks.map((playbook) => ({
      playbookId: playbook.id,
      title: playbook.title,
      description: playbook.description,
      visibility: playbook.visibility,
      ownership: "owner", // Since we're filtering by ownerId
      ruleCount: playbook._count.rules,
      createdAt: playbook.createdAt.toISOString(),
      updatedAt: playbook.updatedAt.toISOString(),
      hits: q ? this.getSearchHits(playbook, q) : [],
    }));

    return {
      items,
      limit,
      offset,
      total,
    };
  }

  public async getPlaybook(playbookId: string, ownerId: string) {
    return await this.db.playbook.findFirst({
      where: {
        id: playbookId,
        ownerId,
      },
      include: {
        _count: {
          select: { rules: true },
        },
      },
    });
  }

  public async updatePlaybook(
    playbookId: string,
    ownerId: string,
    data: UpdatePlaybookData,
  ) {
    const result = await this.db.playbook.updateMany({
      where: {
        id: playbookId,
        ownerId,
      },
      data: {
        ...(data.title !== null &&
          data.title !== undefined && { title: data.title }),
        ...(data.description !== null &&
          data.description !== undefined && { description: data.description }),
        ...(data.visibility !== null &&
          data.visibility !== undefined && { visibility: data.visibility }),
        updatedAt: new Date(),
      },
    });

    if (result.count === 0) {
      return null;
    }

    // Return the updated playbook
    return await this.db.playbook.findFirst({
      where: {
        id: playbookId,
        ownerId,
      },
      include: {
        _count: {
          select: { rules: true },
        },
      },
    });
  }

  public async deletePlaybook(playbookId: string, ownerId: string) {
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

    // Delete all rules associated with the playbook
    await this.db.rule.deleteMany({
      where: { playbookId },
    });

    // Then delete the playbook
    return await this.db.playbook.deleteMany({
      where: {
        id: playbookId,
        ownerId,
      },
    });
  }

  // Rule CRUD operations
  public async createRule(playbookId: string, data: CreateRuleData) {
    // Get the current max order for this playbook
    const maxOrder = await this.db.rule.findFirst({
      where: { playbookId },
      orderBy: { order: "desc" },
      select: { order: true },
    });

    const order = data.order ?? (maxOrder?.order ?? 0) + 1;

    return await this.db.rule.create({
      data: {
        title: data.title,
        starting: data.starting,
        unacceptable: data.unacceptable ?? "",
        fallbacks: data.fallbacks as any,
        exampleLanguage: data.exampleLanguage,
        reasoning: data.reasoning,
        order,
        playbookId,
      },
    });
  }

  public async getRules(
    playbookId: string,
    ownerId: string,
    filters: RuleFilters = {},
  ) {
    const {
      limit = 10,
      offset = 0,
      q,
      sortBy = "order",
      sortOrder = "asc",
    } = filters;

    // First verify the playbook exists and user has access
    const playbook = await this.db.playbook.findFirst({
      where: {
        id: playbookId,
        ownerId,
      },
    });

    if (!playbook) {
      return {
        items: [],
        limit,
        offset,
        total: 0,
      };
    }

    const where: any = { playbookId };

    // Apply search filter
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { starting: { contains: q, mode: "insensitive" } },
        { unacceptable: { contains: q, mode: "insensitive" } },
      ];
    }

    const [rules, total] = await Promise.all([
      this.db.rule.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: offset,
        take: limit,
      }),
      this.db.rule.count({ where }),
    ]);

    // Transform the data to match the API spec
    const items = rules.map((rule) => ({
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
    }));

    return {
      items,
      limit,
      offset,
      total,
      playbookDetails: {
        title: playbook.title,
        description: playbook.description,
        ruleCount: total,
      },
    };
  }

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

    return await this.db.rule.findFirst({
      where: {
        id: ruleId,
        playbookId,
      },
    });
  }

  public async updateRule(
    ruleId: string,
    playbookId: string,
    ownerId: string,
    data: UpdateRuleData,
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

    const result = await this.db.rule.updateMany({
      where: {
        id: ruleId,
        playbookId,
      },
      data: {
        ...(data.title && { title: data.title }),
        ...(data.starting && { starting: data.starting }),
        ...(data.unacceptable && { unacceptable: data.unacceptable }),
        ...(data.fallbacks && { fallbacks: data.fallbacks as any }),
        ...(data.exampleLanguage && { exampleLanguage: data.exampleLanguage }),
        ...(data.reasoning !== undefined && { reasoning: data.reasoning }),
        ...(data.order !== undefined && { order: data.order }),
        updatedAt: new Date(),
      },
    });

    if (result.count === 0) {
      throw new RuleNotFoundError();
    }

    // Return the updated rule
    return await this.db.rule.findFirst({
      where: {
        id: ruleId,
        playbookId,
      },
    });
  }

  public async deleteRule(ruleId: string, playbookId: string, ownerId: string) {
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

    // Delete all RuleExecutions associated with this rule first
    await this.db.ruleExecution.deleteMany({
      where: {
        ruleId,
      },
    });

    // Then delete the rule
    return await this.db.rule.deleteMany({
      where: {
        id: ruleId,
        playbookId,
      },
    });
  }

  private getSearchHits(
    playbook: any,
    query: string,
  ): Array<{ field: string }> {
    const hits: Array<{ field: string }> = [];
    const lowerQuery = query.toLowerCase();

    if (playbook.title.toLowerCase().includes(lowerQuery)) {
      hits.push({ field: "title" });
    }
    if (playbook.description?.toLowerCase().includes(lowerQuery)) {
      hits.push({ field: "description" });
    }

    return hits;
  }
}

export default PlaybookService;
