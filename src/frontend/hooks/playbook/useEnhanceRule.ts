import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation } from "@tanstack/react-query";
import type {
  Fallback,
  EnhancedRuleData,
  RuleEnhancementMode,
} from "@shared/types/playbook";

interface EnhanceRuleRequest {
  playbookId: string;
  mode: RuleEnhancementMode;
  ruleId?: string; // Required for edit mode
  title: string; // Required for both modes
  starting: string; // Required for both modes
  unacceptable?: string;
  fallbacks?: Fallback[];
  reasoning?: string;
}

interface EnhanceRuleResponse {
  mode: RuleEnhancementMode;
  ruleId?: string; // Only present for edit mode
  ruleTitle: string;
  originalRule: {
    starting: string;
    unacceptable: string;
    fallbacks: Fallback[];
  };
  enhancedRule: EnhancedRuleData;
  enhancedAt: string;
}

/**
 * Hook for enhancing a rule using AI.
 * Supports both add mode (new rules) and edit mode (existing rules).
 * @returns Mutation object for enhancing a rule.
 */
export const useEnhanceRule = () => {
  return useMutation({
    mutationFn: async (data: EnhanceRuleRequest) => {
      const {
        playbookId,
        mode,
        ruleId,
        title,
        starting,
        unacceptable,
        fallbacks,
        reasoning,
      } = data;

      // Prepare payload - same structure for both modes
      const payload =
        mode === "edit"
          ? {
              mode: "edit" as const,
              ruleId: ruleId!,
              title,
              starting,
              unacceptable,
              fallbacks,
              reasoning,
            }
          : {
              mode: "add" as const,
              title,
              starting,
              unacceptable,
              fallbacks,
              reasoning,
            };

      const response = await hc.v1.playbooks[":playbookId"].rules.enhance.$post(
        {
          param: {
            playbookId,
          },
          json: payload,
        },
      );

      return (await response.json()) as APIResponse<EnhanceRuleResponse>;
    },
  });
};
