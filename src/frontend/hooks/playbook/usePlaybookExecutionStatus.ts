import { hc } from "@frontend/lib/hc";
import { RuleExecution } from "@prisma/client";
import { APIResponse } from "@shared/responses";
import { useQuery } from "@tanstack/react-query";

export interface PlaybookExecutionStatusResponse {
  executionId: string;
  playbookId: string;
  docId: string;
  status: string;
  totalRules: number;
  matchedRules: number;
  executedAt: string;
  ruleExecutions: RuleExecution[];
}

export const playbookExecutionStatusQueryKey = (
  playbookId: string,
  executionId: string,
) => ["playbook-execution-status", playbookId, executionId] as const;

interface UsePlaybookExecutionStatusParams {
  playbookId: string;
  executionId: string;
  enabled?: boolean;
}

/**
 * Hook for fetching playbook execution status
 * @param params - Parameters including playbookId, executionId, and enabled flag
 * @returns useQuery result for playbook execution status
 */
export const usePlaybookExecutionStatus = ({
  playbookId,
  executionId,
  enabled = true,
}: UsePlaybookExecutionStatusParams) => {
  return useQuery({
    queryKey: playbookExecutionStatusQueryKey(playbookId, executionId),
    queryFn: async () => {
      const response = await (hc.v1.playbooks[":playbookId"] as any).execution[
        ":executionId"
      ].$get({
        param: {
          playbookId,
          executionId,
        },
      });

      return (await response.json()) as APIResponse<PlaybookExecutionStatusResponse>;
    },
    enabled: enabled && !!playbookId && !!executionId,
    refetchInterval: (query) => {
      // Refetch every 2 seconds if execution is still processing
      const status = query.state.data?.data?.status;
      return status === "processing" ? 2000 : false;
    },
  });
};
