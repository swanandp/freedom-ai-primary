import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { playbooksQueryKey } from "./usePlaybooks";
import { infinitePlaybooksQueryKey } from "./useInfinitePlaybooks";

interface DeletePlaybookResponse {
  playbookId: string;
  message: string;
}

/**
 * Hook for deleting a playbook
 * @returns Mutation object for deleting playbooks
 */
export const useDeletePlaybook = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (playbookId: string) => {
      const response = await hc.v1.playbooks[":playbookId"].$delete({
        param: {
          playbookId,
        },
      });

      return (await response.json()) as APIResponse<DeletePlaybookResponse>;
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
