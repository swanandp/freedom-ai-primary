import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useInfiniteQuery } from "@tanstack/react-query";

/**
 * Query key for infinite playbook executions query
 */
export const infinitePlaybookExecutionsQueryKey = [
  "playbooks",
  "executions",
  "infinite",
];

/**
 * Execution history item returned from the API
 */
export interface PlaybookExecutionHistoryItem {
  executionId: string;
  playbookId: string;
  playbookTitle: string;
  status: string;
  startedAt: string;
  completedAt: string;
}

/**
 * Pagination metadata for execution history response
 */
export interface PlaybookExecutionHistoryPageInfo {
  page: number;
  limit: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  totalCount: number;
  totalPages: number;
}

/**
 * Options for the infinite executions hook
 */
interface UseInfinitePlaybookExecutionsOptions {
  /** Document ID - required to filter executions by document */
  documentId: string;
  /** Number of executions to fetch per page. Defaults to 10 */
  limit?: number;
  /** Search query to filter executions by playbook title */
  search?: string;
  /** Whether the query should be executed */
  enabled?: boolean;
}

/**
 * Hook for fetching playbook execution history with infinite scroll pagination
 *
 * @param options - Configuration options for the query
 * @returns useInfiniteQuery result with paginated execution history data
 */
export const useInfinitePlaybookExecutions = (
  options: UseInfinitePlaybookExecutionsOptions,
) => {
  const { documentId, limit = 10, search, enabled } = options;
  const trimmedSearch = search?.trim();

  // Query should be disabled if documentId is empty or if explicitly disabled
  const isEnabled = enabled && !!documentId;

  return useInfiniteQuery({
    queryKey: [
      ...infinitePlaybookExecutionsQueryKey,
      { documentId, limit, search: trimmedSearch },
    ],
    queryFn: async ({ pageParam }) => {
      const page = typeof pageParam === "number" ? pageParam : 1;
      const res = await hc.v1.playbooks.executions.$get({
        query: {
          documentId,
          page: String(page),
          limit: String(limit),
          search: trimmedSearch || undefined,
        },
      });

      return (await res.json()) as APIResponse<{
        executions: PlaybookExecutionHistoryItem[];
        pageInfo: PlaybookExecutionHistoryPageInfo;
      }>;
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.success && lastPage.data?.pageInfo?.hasNextPage) {
        return lastPage.data.pageInfo.page + 1;
      }
      return undefined;
    },
    getPreviousPageParam: (firstPage) => {
      if (firstPage.success && firstPage.data?.pageInfo?.hasPreviousPage) {
        const previousPage = firstPage.data.pageInfo.page - 1;
        return previousPage > 0 ? previousPage : undefined;
      }
      return undefined;
    },
    enabled: isEnabled,
  });
};
