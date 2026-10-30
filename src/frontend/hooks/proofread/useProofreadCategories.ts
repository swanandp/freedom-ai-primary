import { useQuery } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";

export interface ProofreadRule {
  id: string;
  title: string;
  description: string;
  prompt: string;
  categoryId: string;
}

export interface ProofreadCategory {
  id: string;
  title: string;
  slug: string;
  description: string;
  promptHelper: string;
  rules: ProofreadRule[];
}

interface ProofreadCategoryFromAPI {
  id: string;
  title: string;
  slug: string | null;
  description: string;
  promptHelper: string;
  rules: {
    id: string;
    title: string;
    description: string;
  }[];
}

interface ProofreadCategoriesResponse {
  categories: ProofreadCategoryFromAPI[];
}

export const proofreadCategoriesQueryKey = () => ["proofread-categories"];

/**
 * Hook to fetch proofread categories
 */
export const useProofreadCategories = () => {
  return useQuery<ProofreadCategory[], Error>({
    queryKey: proofreadCategoriesQueryKey(),
    queryFn: async () => {
      const response = await hc.v1.proofread.categories.$get({
        query: {},
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Failed to fetch categories");
      }

      const data =
        (await response.json()) as APIResponse<ProofreadCategoriesResponse>;
      const categories = data.data?.categories || [];

      // Transform API response to match our type
      // Filter out categories with null slugs since frontend expects non-null slugs
      return categories
        .filter((cat) => cat.slug !== null && cat.slug !== undefined)
        .map((cat) => ({
          ...cat,
          slug: cat.slug!, // Non-null assertion since we filtered out nulls
          rules: (cat.rules || []).map((rule) => ({
            ...rule,
            prompt: "", // Default empty prompt
            categoryId: cat.id,
          })),
        }));
    },
  });
};
