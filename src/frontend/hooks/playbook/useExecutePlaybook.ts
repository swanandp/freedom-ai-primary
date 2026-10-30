import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { playbookExecutionStatusQueryKey } from "./usePlaybookExecutionStatus";

interface ExecutePlaybookRequest {
  playbookId: string;
  docId: string;
  document: any;
  prompt?: string;
}

interface ExecutePlaybookResponse {
  executionId: string;
  playbookId: string;
  docId: string;
  status: string;
  executedAt: string;
}

/**
 * Hook for executing a playbook
 * @returns useMutation result for executing a playbook
 */
export const useExecutePlaybook = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ExecutePlaybookRequest) => {
      const { playbookId, ...requestBody } = data;

      const response = await (
        hc.v1.playbooks[":playbookId"] as any
      ).execute.$post({
        param: {
          playbookId,
        },
        json: requestBody,
      });

      return (await response.json()) as APIResponse<ExecutePlaybookResponse>;
    },
    onSuccess: (data, variables) => {
      if (!data?.data?.executionId) {
        return;
      }

      // Invalidate execution status for the new execution
      queryClient.invalidateQueries({
        queryKey: playbookExecutionStatusQueryKey(
          variables.playbookId,
          data.data.executionId,
        ),
      });
    },
  });
};
