import { useMutation } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { AttachmentResponse } from "@/backend/api/v1/attachment";

interface FetchAttachmentRequest {
  fileName: string;
  conversationId: string;
  fileSize: string;
}

interface FetchAttachmentResponse extends AttachmentResponse {
  message: string;
}

export const useFetchAttachment = () => {
  return useMutation({
    mutationFn: async (data: FetchAttachmentRequest) => {
      const response = await hc.v1.storage.fetch.$post({
        json: data,
      });

      return (await response.json()) as APIResponse<FetchAttachmentResponse>;
    },
  });
};
