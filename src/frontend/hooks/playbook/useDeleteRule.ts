import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { playbookRulesQueryKey } from "./usePlaybookRules";
import { infinitePlaybookRulesQueryKey } from "./useInfinitePlaybookRules";

interface DeleteRuleRequest {
  playbookId: string;
  ruleId: string;
}

interface DeleteRuleResponse {
  ruleId: string;
  deleted: boolean;
  deletedAt: string;
}

/**
 * Hook for deleting a rule for a specific playbook.
 *
 * @returns Mutation object for deleting a rule.
 */
export const useDeleteRule = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: DeleteRuleRequest) => {
      const { playbookId, ruleId } = data;

      const response = await hc.v1.playbooks[":playbookId"].rules[
        ":ruleId"
      ].$delete({
        param: {
          playbookId,
          ruleId,
        },
      });

      return (await response.json()) as APIResponse<DeleteRuleResponse>;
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
