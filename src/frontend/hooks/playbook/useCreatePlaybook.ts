import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { PlaybookVisibility } from "@shared/types/playbook";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { playbooksQueryKey } from "./usePlaybooks";
import { infinitePlaybooksQueryKey } from "./useInfinitePlaybooks";

interface CreatePlaybookRequest {
  title: string;
  description?: string;
}

interface CreatePlaybookResponse {
  playbookId: string;
  title: string;
  description: string | null;
  visibility: PlaybookVisibility;
  ownership: "owner";
  ruleCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Hook for creating a playbook
 * @returns useMutation result for creating a playbook
 */
export const useCreatePlaybook = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreatePlaybookRequest) => {
      const response = await hc.v1.playbooks.$post({
        json: {
          title: data.title,
          description: data.description,
        },
      });

      return (await response.json()) as APIResponse<CreatePlaybookResponse>;
    },
    onSuccess: () => {
      // Invalidate both playbooks queries to refresh the list
      queryClient.invalidateQueries({
        queryKey: playbooksQueryKey(),
      });
      queryClient.invalidateQueries({
        queryKey: infinitePlaybooksQueryKey,
      });
    },
  });
};
