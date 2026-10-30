import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useQuery } from "@tanstack/react-query";
import type { Fallback } from "@shared/types/playbook";

interface RuleQueryParams {
  limit?: number;
  offset?: number;
  q?: string;
  sortBy?: "createdAt" | "order" | "title";
  sortOrder?: "asc" | "desc";
}

interface RuleItem {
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

export interface PlaybookDetails {
  title: string;
  description: string | null;
  ruleCount: number;
}

interface PlaybookRulesResponse {
  items: RuleItem[];
  limit: number;
  offset: number;
  total: number;
  playbookDetails: PlaybookDetails;
}

export const playbookRulesQueryKey = (
  playbookId: string,
  params?: RuleQueryParams,
) => ["playbooks", playbookId, "rules", params];

/**
 * Hook for fetching rules of a specific playbook.
 *
 * @param playbookId - The ID of the playbook whose rules are to be fetched.
 * @param params - Optional query parameters for filtering, sorting, and paginating rules.
 * @returns Query object for fetching playbook rules.
 */
export const usePlaybookRules = (
  playbookId: string,
  params?: RuleQueryParams,
) => {
  return useQuery({
    queryKey: playbookRulesQueryKey(playbookId, params),
    queryFn: async () => {
      const response = await hc.v1.playbooks[":playbookId"].rules.$get({
        param: {
          playbookId,
        },
        query: {
          limit: params?.limit?.toString(),
          offset: params?.offset?.toString(),
          q: params?.q,
          sortBy: params?.sortBy,
          sortOrder: params?.sortOrder,
        },
      });

      return (await response.json()) as APIResponse<PlaybookRulesResponse>;
    },
    enabled: Boolean(playbookId),
  });
};
