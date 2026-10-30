import { selectedAttachmentIdsAtom } from "@/frontend/atoms/conversations";
import { selectionContextAtom } from "@/frontend/atoms/document";
import { useMessages } from "@/frontend/hooks/chat/useMessages";
import { hc } from "@/frontend/lib/hc";
import { getDocument } from "@/frontend/lib/office/word";
import {
  addComment,
  getHyperlinks,
  getTableData,
  getParagraphFormatting,
} from "@/frontend/lib/office/tools-execute";
import type { CitationData } from "@/frontend/types";
import type { SubmitHandler } from "@/frontend/components/assistant/inputs";
import { UIMessage, useChat as useAIChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai";
import { useAtomValue } from "jotai";
import { useParams } from "react-router";
import { useEffect, useState } from "react";
// import { useQueryClient } from "@tanstack/react-query";

const automaticexecutions = {
  addComment,
  getHyperlinks,
  getTableData,
  getParagraphFormatting,
};

const useChat = () => {
  const { id } = useParams<{ id: string }>();
  const { data: messagesData } = useMessages(id);
  // const queryClient = useQueryClient();
  const selectedAttachmentIds = useAtomValue(selectedAttachmentIdsAtom);
  const selectionContext = useAtomValue(selectionContextAtom);

  // State for live citation data during streaming
  const [currentCitations, setCurrentCitations] = useState<CitationData | null>(
    null,
  );

  const chat = useAIChat({
    messages: (messagesData?.data ?? []) as UIMessage[], // load previous messages if conversation exists
    transport: new DefaultChatTransport({
      api: id
        ? hc.v1.assistant.conversations[":id"].messages.$url({
            param: { id: id! },
          }).pathname
        : undefined,
      body: {
        attachmentIds: selectedAttachmentIds,
        selectionContext,
      },
      async prepareSendMessagesRequest({ messages, id, body }) {
        // Get document context for the request
        const document = await getDocument();
        // only send the last message to the server, reducing the amount of data sent to the server & improving performance
        return {
          body: {
            messages,
            id,
            attachmentIds: body?.attachmentIds,
            selectionContext: body?.selectionContext,
            document,
          },
        };
      },
    }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    async onToolCall({ toolCall }) {
      // Check if it's a dynamic tool first for proper type narrowing
      if (toolCall.dynamic) {
        return;
      }
      if (
        automaticexecutions[
          toolCall.toolName as keyof typeof automaticexecutions
        ]
      ) {
        const result = await automaticexecutions[
          toolCall.toolName as keyof typeof automaticexecutions
        ](toolCall.input as any);
        chat.addToolResult({
          toolCallId: toolCall.toolCallId,
          output: result,
          tool: toolCall.toolName,
        });
      }
    },
    // Handle streaming citation data
    onData: (dataPart) => {
      if (dataPart.type === "data-citations") {
        setCurrentCitations(dataPart.data as CitationData);
      }
    },
    onFinish: () => {
      // Clear streaming citations when response completes
      setCurrentCitations(null);
    },
    // By default, the useChat hook will trigger a render every time a new chunk is received.
    // We're throttling the updates to 50ms to prevent excessive re-renders.
    experimental_throttle: 500,
  });

  // Sync loaded messages with chat state when messagesData changes
  // The useChat hook only uses the `messages` prop for initial state.
  // When navigating to a conversation, messagesData is initially undefined
  // and loads asynchronously. Without this sync, chat.messages stays empty even after data loads,
  // causing the ConversationEmptyState to show instead of the actual messages.
  useEffect(() => {
    if (messagesData?.data) {
      chat.setMessages(messagesData.data as UIMessage[]);
    }
    // Only depend on messagesData?.data, NOT chat.setMessages
    // chat.setMessages changes on every render and causes infinite loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messagesData?.data]);

  const handleSubmit: SubmitHandler = async (params) => {
    if (params.text.trim()) {
      await chat.sendMessage(
        {
          text: params.text.trim(),
        },
        {
          body: {
            // document will be attached in prepareSendMessagesRequest
            attachmentIds: selectedAttachmentIds,
            selectionContext,
          },
        },
      );
    }
  };

  // Wrap addToolResult to optimistically update local messages and persist debounced
  const addToolResult = async (
    ...args: Parameters<typeof chat.addToolResult>
  ) => {
    const toolResultData = args[0];
    try {
      chat.setMessages((prev) => {
        return (prev as UIMessage[]).map((message) => ({
          ...message,
          parts: message.parts.map((part) => {
            const p = part as any;
            if (
              p &&
              typeof p === "object" &&
              typeof p.type === "string" &&
              p.type.startsWith("tool-") &&
              p.toolCallId === toolResultData.toolCallId
            ) {
              return {
                ...p,
                state: "output-available",
                output: toolResultData.output,
                errorText: undefined,
              } as any;
            }
            return part;
          }),
        }));
      });
    } catch (e) {
      console.error("[useChat] local addToolResult update failed", e);
    }
    const result = await chat.addToolResult(...args);
    return result;
  };

  return {
    ...chat,
    addToolResult,
    currentCitations,
    handleSubmit,
  };
};

export default useChat;
