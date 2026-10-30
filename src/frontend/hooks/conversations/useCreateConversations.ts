import { uniqueDocumentIdAtom } from "@frontend/atoms/document";
import { hc } from "@frontend/lib/hc";
import { Conversation } from "@prisma/client";
import { APIResponse } from "@shared/responses";
import { useMutation } from "@tanstack/react-query";
import { useAtomValue } from "jotai";

export const useCreateConversations = () => {
  const uniqueDocumentId = useAtomValue(uniqueDocumentIdAtom);
  return useMutation({
    mutationFn: async () => {
      if (!uniqueDocumentId) {
        throw new Error("Word document is not initialized");
      }

      const response = await hc.v1.assistant.conversations.$post({
        json: {
          documentId: uniqueDocumentId,
        },
      });

      return (await response.json()) as APIResponse<Conversation | undefined>;
    },
  });
};
