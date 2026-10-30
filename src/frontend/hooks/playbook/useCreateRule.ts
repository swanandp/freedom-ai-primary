import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { playbookRulesQueryKey } from "./usePlaybookRules";
import { infinitePlaybookRulesQueryKey } from "./useInfinitePlaybookRules";
import type { Fallback } from "@shared/types/playbook";

interface CreateRuleRequest {
  playbookId: string;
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

interface CreateRuleResponse {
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
 * Hook for creating a rule for a specific playbook.
 *
 * @returns Mutation object for creating a rule.
 */
export const useCreateRule = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateRuleRequest) => {
      const { playbookId, ...ruleData } = data;

      const response = await hc.v1.playbooks[":playbookId"].rules.$post({
        param: {
          playbookId,
        },
        json: ruleData,
      });

      return (await response.json()) as APIResponse<CreateRuleResponse>;
    },
    onSuccess: (_, variables) => {
      // Invalidate rules query for this playbook to refresh the list
      queryClient.invalidateQueries({
        queryKey: playbookRulesQueryKey(variables.playbookId),
      });
      queryClient.invalidateQueries({
        queryKey: infinitePlaybookRulesQueryKey(variables.playbookId),
      });
    },
  });
};
