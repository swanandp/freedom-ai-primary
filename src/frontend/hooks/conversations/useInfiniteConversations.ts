import { hc } from "@frontend/lib/hc";
import { Conversation } from "@prisma/client";
import { APIResponse } from "@shared/responses";
import { useInfiniteQuery } from "@tanstack/react-query";

/**
 * Query key for infinite conversations query
 */
export const infiniteConversationsQueryKey = ["conversations", "infinite"];

/**
 * Options for useInfiniteConversations hook
 */
interface UseInfiniteConversationsOptions {
  /** Number of conversations to fetch per page. Defaults to 10 */
  limit?: number;
  /** Search query to filter conversations by title */
  search?: string;
  /** Document ID to filter conversations */
  documentId: string;
}

/**
 * Pagination information returned from the API
 */
interface ConversationsPageInfo {
  /** Current page number */
  page: number;
  /** Number of items per page */
  limit: number;
  /** Total number of conversations matching the query */
  totalCount: number;
  /** Total number of pages available */
  totalPages: number;
  /** Whether there are more pages to load */
  hasNextPage: boolean;
  /** Whether there are previous pages available */
  hasPreviousPage: boolean;
}

/**
 * Hook for fetching conversations with infinite scroll pagination
 *
 * @param options - Configuration options for the query
 * @returns useInfiniteQuery result with paginated conversations data
 */
const useInfiniteConversations = (
  options?: UseInfiniteConversationsOptions,
) => {
  const { limit = 10, search, documentId } = options || {};

  return useInfiniteQuery({
    queryKey: [...infiniteConversationsQueryKey, { documentId, search, limit }],
    queryFn: async ({ pageParam }) => {
      const res = await hc.v1.assistant.conversations.$get({
        query: {
          page: String(pageParam),
          limit: String(limit),
          documentId: documentId ?? undefined,
          search: search ?? undefined,
        },
      });
      return (await res.json()) as APIResponse<{
        conversations: Conversation[];
        pageInfo: ConversationsPageInfo;
      }>;
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.success && lastPage.data?.pageInfo.hasNextPage) {
        return lastPage.data.pageInfo.page + 1;
      }
      return undefined;
    },
    getPreviousPageParam: (firstPage) => {
      if (firstPage.success && firstPage.data?.pageInfo.hasPreviousPage) {
        return firstPage.data.pageInfo.page - 1;
      }
      return undefined;
    },
    enabled: Boolean(documentId),
  });
};

export default useInfiniteConversations;
