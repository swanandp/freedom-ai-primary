import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useQuery } from "@tanstack/react-query";

export type SuggestEditStatus =
  | "not-started"
  | "in-progress"
  | "completed"
  | "failed";

export type OverallStatus = "completed" | "in_progress" | "not_started";

export interface RuleStatusItem {
  ruleId: string;
  ruleTitle: string;
  suggestEditStatus: SuggestEditStatus;
  toolCalls: any[];
}

export interface SuggestAllEditsStatusResponse {
  executionId: string;
  playbookId: string;
  status: OverallStatus;
  totalRules: number;
  completedRules: number;
  failedRules: number;
  rules: RuleStatusItem[];
  startedAt: string;
}

interface UseSuggestAllEditsStatusParams {
  playbookId: string;
  executionId: string;
  enabled?: boolean;
  /**
   * Custom refetch interval in milliseconds.
   * If not provided, will auto-refetch every 2 seconds when status is "in_progress"
   */
  refetchInterval?: number | false;
}

/**
 * Hook for fetching the status of the async suggest all edits operation.
 * Automatically polls every 2 seconds while the operation is in progress.
 * Stops polling when the operation is completed or not started.
 *
 * @param params - Parameters including playbookId, executionId, and optional enabled flag
 * @returns useQuery result for suggest all edits status
 */
export const useSuggestAllEditsStatus = ({
  playbookId,
  executionId,
  enabled = true,
  refetchInterval,
}: UseSuggestAllEditsStatusParams) => {
  return useQuery({
    queryKey: ["suggest-all-edits-status", playbookId, executionId],
    queryFn: async () => {
      const response = await (
        hc.v1.playbooks[":playbookId"].suggestAllEdit.status as any
      )[":executionId"].$get({
        param: {
          playbookId,
          executionId,
        },
      });

      return (await response.json()) as APIResponse<SuggestAllEditsStatusResponse>;
    },
    enabled: enabled && !!playbookId && !!executionId,
    refetchInterval: (query) => {
      // If custom refetchInterval is provided, use it
      if (refetchInterval !== undefined) {
        return refetchInterval;
      }

      // Auto-refetch every 2 seconds if status is not completed
      // This handles race condition where first fetch might return "not_started"
      const status = query.state.data?.data?.status;
      return status === "in_progress" || status === "not_started"
        ? 2000
        : false;
    },
  });
};
