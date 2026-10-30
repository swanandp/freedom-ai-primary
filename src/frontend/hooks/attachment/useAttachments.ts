import { useQuery } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import type { Attachment } from "@prisma/client";

interface AttachmentsResponse {
  attachments: Attachment[];
}

export const attachmentsQueryKey = (conversationId?: string | null) => [
  "attachments",
  conversationId,
];

export const useAttachments = (conversationId?: string | null) => {
  return useQuery({
    enabled: Boolean(conversationId),
    queryKey: attachmentsQueryKey(conversationId),
    queryFn: async () => {
      if (!conversationId) {
        return null;
      }

      const response = await hc.v1.storage.conversations[
        ":conversationId"
      ].attachments.$get({
        param: {
          conversationId,
        },
      });

      return (await response.json()) as APIResponse<AttachmentsResponse>;
    },
  });
};
