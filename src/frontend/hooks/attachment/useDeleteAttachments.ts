import { useMutation, useQueryClient } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import type { Attachment } from "@prisma/client";
import { attachmentsQueryKey } from "./useAttachments";

interface DeleteAttachmentsRequest {
  attachmentIds: string[];
}

interface DeleteAttachmentsResponse {
  attachments: Attachment[];
  message: string;
}

export const useDeleteAttachments = (conversationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: DeleteAttachmentsRequest) => {
      const response = await hc.v1.storage.conversations[
        ":conversationId"
      ].attachments.$delete({
        param: {
          conversationId,
        },
        json: data,
      });

      return (await response.json()) as APIResponse<DeleteAttachmentsResponse>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: attachmentsQueryKey(conversationId),
      });
    },
  });
};
