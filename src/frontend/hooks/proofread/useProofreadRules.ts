import { useQuery } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { type ProofreadRule } from "./useProofreadCategories";

interface ProofreadRulesResponse {
  rules: ProofreadRule[];
}

export const proofreadRulesQueryKey = (categoryId: string) => [
  "proofread-rules",
  categoryId,
];

/**
 * Hook to fetch proofread rules for a specific category
 */
export const useProofreadRules = ({ categoryId }: { categoryId: string }) => {
  return useQuery<ProofreadRule[], Error>({
    queryKey: proofreadRulesQueryKey(categoryId),
    queryFn: async () => {
      const response = await hc.v1.proofread.categories[
        ":categoryId"
      ].rules.$get({
        param: { categoryId },
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Failed to fetch rules");
      }

      const data =
        (await response.json()) as APIResponse<ProofreadRulesResponse>;
      return data.data?.rules || [];
    },
  });
};
