import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation } from "@tanstack/react-query";

/**
 * Current match analysis for a rule
 */
interface CurrentMatch {
  score: number;
  reasoning: string;
}

/**
 * Suggestion for improving a rule
 */
interface RuleSuggestion {
  text: string;
  reasoning: string;
  confidence: number;
}

/**
 * Suggestions structure returned by the LLM
 */
interface Suggestions {
  currentMatch: CurrentMatch;
  suggestions: RuleSuggestion[];
  overallAnalysis: string;
}

interface SuggestRuleRequest {
  playbookId: string;
  ruleId: string;
  document: any;
  position?: string;
}

interface SuggestRuleResponse {
  ruleId: string;
  ruleTitle: string;
  position: string;
  suggestions: Suggestions;
  documentContext: {
    xml: string;
  };
}

/**
 * Hook for getting rule position suggestions.
 * Analyzes how well a rule matches the document and provides improvement suggestions.
 *
 * @returns Mutation object for generating rule suggestions
 */
export const useSuggestRule = () => {
  return useMutation({
    mutationFn: async (data: SuggestRuleRequest) => {
      const { playbookId, ruleId, ...requestBody } = data;

      const response = await (
        hc.v1.playbooks[":playbookId"].rules[":ruleId"] as any
      ).suggest.$post({
        param: {
          playbookId,
          ruleId,
        },
        json: requestBody,
      });

      return (await response.json()) as APIResponse<SuggestRuleResponse>;
    },
  });
};
