import { useQuery } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { InferResponseType } from "hono";

export const messagesQueryKey = (conversationId?: string | null) => [
  "messages",
  conversationId,
];

const $get = hc.v1.assistant.conversations[":id"].messages.$get;

export type MessagesQueryData = InferResponseType<typeof $get>;

export const useMessages = (conversationId?: string | null) => {
  return useQuery({
    enabled: Boolean(conversationId),
    queryKey: messagesQueryKey(conversationId),
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    queryFn: async () => {
      if (!conversationId) {
        return null;
      }
      const messages = await $get({
        param: {
          id: conversationId,
        },
      });
      return await messages.json();
    },
  });
};
