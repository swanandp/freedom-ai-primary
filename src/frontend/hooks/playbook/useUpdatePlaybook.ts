import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { playbooksQueryKey } from "./usePlaybooks";
import { infinitePlaybooksQueryKey } from "./useInfinitePlaybooks";
import { PlaybookVisibility } from "@shared/types/playbook";

interface UpdatePlaybookRequest {
  playbookId: string;
  title?: string;
  description?: string;
  visibility?: PlaybookVisibility;
}

interface UpdatePlaybookResponse {
  playbookId: string;
  title: string;
  description: string | null;
  visibility: PlaybookVisibility;
  updatedAt: string;
}

/**
 * Hook for updating a playbook.
 *
 * @returns Mutation object for updating a playbook.
 */
export const useUpdatePlaybook = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: UpdatePlaybookRequest) => {
      const { playbookId, ...updateData } = data;

      const response = await hc.v1.playbooks[":playbookId"].$patch({
        param: {
          playbookId,
        },
        json: updateData,
      });

      return (await response.json()) as APIResponse<UpdatePlaybookResponse>;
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
