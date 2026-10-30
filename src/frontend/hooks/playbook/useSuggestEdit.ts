import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getDocument } from "@frontend/lib/office/word/document";
import { Position } from "@/frontend/components/playbook/execute/position-selector";
import { playbookExecutionStatusQueryKey } from "./usePlaybookExecutionStatus";

/**
 * Tool call structure returned by the AI agent
 */
export interface ToolCall {
  type: "tool-call";
  toolCallId: string;
  toolName: string;
  input: Record<string, any>;
}

interface SuggestEditRequest {
  playbookId: string;
  ruleId: string;
  position?: Position;
  executionId?: string;
}

export interface SuggestEditResponse {
  ruleId: string;
  ruleTitle: string;
  position: Position;
  suggestions: ToolCall[];
  documentContext: string;
  generatedAt: string;
}

/**
 * Hook for getting AI-powered edit suggestions for a specific rule.
 * Uses the playbook rule configuration to generate contextual suggestions.
 *
 * @returns Mutation object for generating edit suggestions
 */
export const useSuggestEdit = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: SuggestEditRequest) => {
      const { playbookId, ruleId, ...requestBody } = data;

      // Fetch document context
      const document = await getDocument();

      const response = await (
        hc.v1.playbooks[":playbookId"].rules[":ruleId"] as any
      ).suggestEdit.$post({
        param: {
          playbookId,
          ruleId,
        },
        json: {
          ...requestBody,
          document,
        },
      });

      return (await response.json()) as APIResponse<SuggestEditResponse>;
    },
    onSuccess: (_, variables) => {
      // If executionId is provided, tool calls are stored in the database
      // Invalidate execution status to refresh the stored tool calls
      if (variables.executionId) {
        queryClient.invalidateQueries({
          queryKey: playbookExecutionStatusQueryKey(
            variables.playbookId,
            variables.executionId,
          ),
        });
      }
    },
  });
};
