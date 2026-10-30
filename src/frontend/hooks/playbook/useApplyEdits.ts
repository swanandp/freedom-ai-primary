import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { playbookExecutionStatusQueryKey } from "./usePlaybookExecutionStatus";

/**
 * Edit item to be applied to a rule execution
 */
interface EditItem {
  ruleId: string;
  toolId: string;
  status: string;
}

/**
 * Result of applying a single edit
 */
interface EditResult {
  ruleId: string;
  status: "success" | "not_found" | "error";
  message: string;
  toolCalls?: any[];
}

interface ApplyEditsRequest {
  playbookId: string;
  executionId: string;
  edits: EditItem[];
}

interface ApplyEditsResponse {
  executionId: string;
  totalEdits: number;
  successfulEdits: number;
  failedEdits: number;
  results: EditResult[];
  appliedAt: string;
}

/**
 * Hook for applying edits to a document based on playbook execution.
 * Updates the status of tool calls within rule executions.
 *
 * @returns Mutation object for applying edits
 */
export const useApplyEdits = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ApplyEditsRequest) => {
      const { playbookId, executionId, edits } = data;

      const response = await (
        hc.v1.playbooks[":playbookId"].executions[":executionId"] as any
      ).applyEdits.$post({
        param: {
          playbookId,
          executionId,
        },
        json: {
          edits,
        },
      });

      return (await response.json()) as APIResponse<ApplyEditsResponse>;
    },
    onSuccess: (_, variables) => {
      // Invalidate execution status query to refresh the execution details
      queryClient.invalidateQueries({
        queryKey: playbookExecutionStatusQueryKey(
          variables.playbookId,
          variables.executionId,
        ),
      });
    },
  });
};
