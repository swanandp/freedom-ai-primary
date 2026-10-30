import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { conversationsQueryKey } from "./useConversations";
import { toast } from "sonner";

/**
 * Hook for deleting a conversation
 * @returns Mutation object for deleting conversations
 */
const useDeleteConversation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      const res = await hc.v1.assistant.conversations[":id"].$delete({
        param: {
          id: conversationId,
        },
      });
      return (await res.json()) as APIResponse<null>;
    },
    onSuccess: () => {
      toast.success("Conversation deleted successfully", {
        position: "bottom-center",
      });
      // Invalidate conversations query to refresh the list
      queryClient.invalidateQueries({
        queryKey: conversationsQueryKey,
      });
    },
    onError: (error) => {
      toast.error(
        error.message || "Failed to delete conversation. Please try again.",
        {
          position: "bottom-center",
        },
      );
    },
  });
};

export default useDeleteConversation;
