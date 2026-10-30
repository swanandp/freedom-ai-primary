import { useMutation, useQueryClient } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import type { Attachment } from "@prisma/client";
import { attachmentsQueryKey } from "./useAttachments";

interface ConfirmAttachmentRequest {
  attachmentId: string;
}

interface ConfirmAttachmentResponse {
  attachment: Attachment;
  message: string;
}

export const useConfirmAttachment = (conversationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ConfirmAttachmentRequest) => {
      const response = await hc.v1.storage.conversations[
        ":conversationId"
      ].attachments.$post({
        param: {
          conversationId,
        },
        json: data,
      });

      return (await response.json()) as APIResponse<ConfirmAttachmentResponse>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: attachmentsQueryKey(conversationId),
      });
    },
  });
};
