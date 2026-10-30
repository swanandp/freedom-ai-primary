import { uniqueDocumentIdAtom } from "@frontend/atoms/document";
import { hc } from "@frontend/lib/hc";
import { Conversation } from "@prisma/client";
import { APIResponse } from "@shared/responses";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";

export const conversationsQueryKey = ["conversations"];

const useConversations = () => {
  const unqiueDocumentId = useAtomValue(uniqueDocumentIdAtom);
  return useQuery({
    queryKey: conversationsQueryKey,
    queryFn: async () => {
      const res = await hc.v1.assistant.conversations.$get({
        query: {
          documentId: unqiueDocumentId || undefined,
        },
      });
      return (await res.json()) as APIResponse<{
        conversations: Conversation[];
      }>;
    },
    enabled: Boolean(unqiueDocumentId),
  });
};

export default useConversations;
