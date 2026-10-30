import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";

interface SuggestAllEditsRequest {
  playbookId: string;
  executionId: string;
}

export interface SuggestAllEditsResponse {
  executionId: string;
  playbookId: string;
  totalRules: number;
}

/**
 * Hook for triggering AI-powered edit suggestions for all rules in a playbook (async).
 * This starts a background process that generates edit suggestions for every rule.
 * Use useSuggestAllEditsStatus to poll the status and get results.
 *
 * @returns Mutation object for triggering suggest all edits
 */
export const useSuggestAllEdits = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: SuggestAllEditsRequest) => {
      const { playbookId, executionId } = data;

      const response = await (
        hc.v1.playbooks[":playbookId"] as any
      ).suggestAllEdit.$post({
        param: {
          playbookId,
        },
        json: {
          executionId,
        },
      });

      return (await response.json()) as APIResponse<SuggestAllEditsResponse>;
    },
    onSuccess: (_data, variables) => {
      // Invalidate the status query to start polling
      queryClient.invalidateQueries({
        queryKey: [
          "suggest-all-edits-status",
          variables.playbookId,
          variables.executionId,
        ],
      });
    },
  });
};
