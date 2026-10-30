import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useQuery } from "@tanstack/react-query";
import { PlaybookFilter, PlaybookVisibility } from "@shared/types/playbook";

interface PlaybookQueryParams {
  filter?: PlaybookFilter;
  q?: string;
  limit?: number;
  offset?: number;
  sortBy?: "createdAt" | "updatedAt" | "title";
  sortOrder?: "asc" | "desc";
}

interface PlaybookItem {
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

interface PlaybooksResponse {
  items: PlaybookItem[];
  limit: number;
  offset: number;
  total: number;
}

export const playbooksQueryKey = (params?: PlaybookQueryParams) => [
  "playbooks",
  params,
];

/**
 * Hook for fetching playbooks
 * @param params - Query parameters for fetching playbooks
 * @returns Query object for fetching playbooks
 */
export const usePlaybooks = (params?: PlaybookQueryParams) => {
  return useQuery({
    queryKey: playbooksQueryKey(params),
    queryFn: async () => {
      const response = await hc.v1.playbooks.$get({
        query: {
          filter: params?.filter,
          q: params?.q,
          limit: params?.limit?.toString(),
          offset: params?.offset?.toString(),
          sortBy: params?.sortBy,
          sortOrder: params?.sortOrder,
        },
      });

      return (await response.json()) as APIResponse<PlaybooksResponse>;
    },
  });
};
