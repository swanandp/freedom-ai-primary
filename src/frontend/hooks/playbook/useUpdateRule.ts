import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { playbookRulesQueryKey } from "./usePlaybookRules";
import { infinitePlaybookRulesQueryKey } from "./useInfinitePlaybookRules";
import type { Fallback } from "@shared/types/playbook";

interface UpdateRuleRequest {
  playbookId: string;
  ruleId: string;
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

interface UpdateRuleResponse {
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
 * Hook for updating a rule for a specific playbook.
 * @returns useMutation result for updating a rule.
 */
export const useUpdateRule = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UpdateRuleRequest) => {
      const { playbookId, ruleId, ...updateData } = data;

      const response = await hc.v1.playbooks[":playbookId"].rules[
        ":ruleId"
      ].$patch({
        param: {
          playbookId,
          ruleId,
        },
        json: updateData,
      });

      return (await response.json()) as APIResponse<UpdateRuleResponse>;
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
