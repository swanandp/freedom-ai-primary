import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { Fallback } from "@shared/types/playbook";

/**
 * Query key for infinite playbook rules query
 */
export const infinitePlaybookRulesQueryKey = (playbookId: string) => [
  "playbooks",
  playbookId,
  "rules",
  "infinite",
];

/**
 * Rule item returned from API
 */
export interface RuleItem {
  ruleId: string;
  order: number;
  title: string;
  starting: string;
  unacceptable: string;
  fallbacks: Fallback[];
  exampleLanguage?: {
    starting?: string;
    unacceptable?: string;
  };
  reasoning: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Options for useInfinitePlaybookRules hook
 */
interface UseInfinitePlaybookRulesOptions {
  /** Number of rules to fetch per page. Defaults to 10 */
  limit?: number;
  /** Search query to filter rules by title */
  search?: string;
  /** Sort by field */
  sortBy?: "createdAt" | "order" | "title";
  /** Sort order */
  sortOrder?: "asc" | "desc";
}

/**
 * Hook for fetching playbook rules with infinite scroll pagination
 *
 * @param playbookId - The playbook ID to fetch rules for
 * @param options - Configuration options for the query
 * @returns useInfiniteQuery result with paginated rules data
 */
const useInfinitePlaybookRules = (
  playbookId: string,
  options?: UseInfinitePlaybookRulesOptions,
) => {
  const {
    limit = 10,
    search,
    sortBy = "order",
    sortOrder = "asc",
  } = options || {};

  return useInfiniteQuery({
    queryKey: [
      ...infinitePlaybookRulesQueryKey(playbookId),
      { search, limit, sortBy, sortOrder },
    ],
    queryFn: async ({ pageParam }) => {
      const offset = (pageParam - 1) * limit;
      const res = await hc.v1.playbooks[":playbookId"].rules.$get({
        param: {
          playbookId,
        },
        query: {
          q: search ?? undefined,
          limit: String(limit),
          offset: String(offset),
          sortBy,
          sortOrder,
        },
      });
      return (await res.json()) as APIResponse<{
        items: RuleItem[];
        limit: number;
        offset: number;
        total: number;
        playbookDetails: {
          title: string;
          description: string | null;
          ruleCount: number;
        };
      }>;
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.success && lastPage.data) {
        const { offset, limit, total } = lastPage.data;
        const hasMore = offset + limit < total;
        return hasMore ? allPages.length + 1 : undefined;
      }
      return undefined;
    },
    getPreviousPageParam: (firstPage, allPages) => {
      if (firstPage.success && firstPage.data) {
        const currentPage = allPages.length;
        return currentPage > 1 ? currentPage - 1 : undefined;
      }
      return undefined;
    },
    enabled: Boolean(playbookId),
  });
};

export { useInfinitePlaybookRules };
