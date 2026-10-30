import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { infinitePlaybookExecutionsQueryKey } from "./useInfinitePlaybookExecutions";
import { toast } from "sonner";

interface DeletePlaybookExecutionResponse {
  executionId: string;
  deleted: boolean;
  deletedAt: string;
}

/**
 * Hook for deleting a playbook execution
 */
export const useDeletePlaybookExecution = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (executionId: string) => {
      const response = await hc.v1.playbooks.executions[":executionId"].$delete(
        {
          param: {
            executionId,
          },
        },
      );

      return (await response.json()) as APIResponse<DeletePlaybookExecutionResponse>;
    },
    onSuccess: () => {
      toast.success("Playbook execution deleted successfully", {
        position: "bottom-center",
      });
      // Invalidate playbook executions query to refresh the list
      queryClient.invalidateQueries({
        queryKey: infinitePlaybookExecutionsQueryKey,
      });
    },
    onError: (error) => {
      toast.error(
        error.message ||
          "Failed to delete playbook execution. Please try again.",
        {
          position: "bottom-center",
        },
      );
    },
  });
};
