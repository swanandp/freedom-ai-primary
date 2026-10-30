import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useInfiniteQuery } from "@tanstack/react-query";
import { PlaybookFilter, PlaybookVisibility } from "@shared/types/playbook";

/**
 * Query key for infinite playbooks query
 */
export const infinitePlaybooksQueryKey = ["playbooks", "infinite"];

/**
 * Playbook item returned from API
 */
export interface PlaybookItem {
  playbookId: string;
  title: string;
  description: string | null;
  visibility: PlaybookVisibility;
  ownership: "owner";
  ruleCount: number;
  createdAt: string;
  updatedAt: string;
  hits: string[];
}

/**
 * Options for useInfinitePlaybooks hook
 */
interface UseInfinitePlaybooksOptions {
  /** Number of playbooks to fetch per page. Defaults to 10 */
  limit?: number;
  /** Search query to filter playbooks by title or description */
  search?: string;
  /** Filter by visibility/ownership: all, private, or shared */
  filter?: PlaybookFilter;
}

/**
 * Hook for fetching playbooks with infinite scroll pagination
 *
 * @param options - Configuration options for the query
 * @returns useInfiniteQuery result with paginated playbooks data
 */
const useInfinitePlaybooks = (options?: UseInfinitePlaybooksOptions) => {
  const { limit = 10, search, filter = "all" } = options || {};

  return useInfiniteQuery({
    queryKey: [...infinitePlaybooksQueryKey, { filter, search, limit }],
    queryFn: async ({ pageParam }) => {
      const offset = (pageParam - 1) * limit;
      const res = await hc.v1.playbooks.$get({
        query: {
          filter,
          q: search ?? undefined,
          limit: String(limit),
          offset: String(offset),
          sortBy: "updatedAt",
          sortOrder: "desc",
        },
      });
      return (await res.json()) as APIResponse<{
        items: PlaybookItem[];
        limit: number;
        offset: number;
        total: number;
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
  });
};

export { useInfinitePlaybooks };
