import {
  ChatStatus,
  DataUIPart,
  getToolName,
  isToolUIPart,
  ToolUIPart,
  UIDataTypes,
  UIMessage,
  UITools,
} from "ai";
import { useMemo, useCallback, Fragment } from "react";
import {
  Message,
  MessageContent,
} from "@frontend/components/ui/ai-elements/message";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@frontend/components/ui/ai-elements/conversation";
import { Response } from "@frontend/components/ui/ai-elements/response";
import ToolInvocation from "@frontend/components/assistant/tool-invocation";
import type { useChat } from "@ai-sdk/react";
import { ChangeMode } from "@frontend/lib/office/modes";
import { withTrackingMode } from "@frontend/hooks/utils/useToolExecution";
import { _executeTool } from "@frontend/hooks/utils/useToolExecution";
import { sanitizeReasoningText } from "@/frontend/lib/assistant/sanitize-reasoning";
import { MessageError } from "./message-error";
import { MessageLoader } from "./message-loader";
import { MessagesEmptyState } from "./messages-empty-state";

import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@frontend/components/ui/ai-elements/reasoning";
import { MessageActions } from "./message-actions";
import ApplyAllTools from "./apply-all-tools";
import { toast } from "sonner";
import type { CitationData } from "@frontend/types";
import Citations from "./citations";
import { useAtom } from "jotai";
import { isExecutingToolsAtom } from "@frontend/atoms/execution";

interface MessageListProps {
  messages: UIMessage[];
  status: ChatStatus;
  currentCitations?: CitationData | null;
  addToolResult: ReturnType<typeof useChat>["addToolResult"];
  error: ReturnType<typeof useChat>["error"];
  regenerate: ReturnType<typeof useChat>["regenerate"];
  isLastAssistantMessage: (messageId: string) => boolean;
  saveMessages?: () => Promise<void>;
}

const SUGGESTION_DISMISSED_BY_USER = "SUGGESTION_DISMISSED_BY_USER";

const messageHasNonEmptyText = (message: UIMessage) =>
  message.parts.some(
    (part) =>
      (part.type === "text" || part.type === "reasoning") && part.text.trim(),
  );

const getTitleFromReasoning = (text: string | undefined): string => {
  if (!text) return "";
  const headingMatches = text.match(/\*\*(.*?)\*\*/g);
  if (headingMatches && headingMatches.length > 0) {
    return headingMatches[headingMatches.length - 1]
      .replace(/\*\*/g, "")
      .trim();
  }
  return text.split("\n")[0]?.replaceAll("*", "") || "";
};

function MessageList({
  messages,
  status,
  currentCitations,
  addToolResult,
  error,
  regenerate,
  isLastAssistantMessage,
  saveMessages,
}: MessageListProps) {
  // Use the tool execution hook
  const [isExecutingTools, setIsExecutingTools] = useAtom(isExecutingToolsAtom);

  const showLoader = useMemo(() => {
    if (status === "submitted") return true;
    if (status !== "streaming") return false;

    // In streaming, show loader until the last assistant message has non-empty text
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === "assistant") {
        return !messageHasNonEmptyText(m);
      }
    }
    // If there is no assistant message yet, still show loader
    return true;
  }, [messages, status]);

  const loaderMessage = useMemo(() => {
    return isExecutingTools ? "Applying..." : "Thinking...";
  }, [isExecutingTools]);

  const handleModeSelection = useCallback(
    async (toolPart: ToolUIPart<UITools>, mode: ChangeMode) => {
      setIsExecutingTools(true);
      let revertMode;
      if (
        mode === ChangeMode.TRACK_AND_COMMENT ||
        mode === ChangeMode.TRACK_CHANGES
      ) {
        revertMode = await withTrackingMode();
      }
      await _executeTool(
        toolPart,
        mode,
        undefined,
        async (toolName, _toolId, output) => {
          // Add tool result on success
          await addToolResult({
            toolCallId: _toolId,
            output,
            tool: toolName,
          });
          const message = messages.find((msg) =>
            msg.parts.some(
              (part) =>
                isToolUIPart(part) && part.toolCallId === toolPart.toolCallId,
            ),
          );

          /**
           * Messages array is not empty but we are getting it empty in this component. So adding an extra check to always save messages after tool execution.
           *
           */
          if (
            !isLastAssistantMessage(message?.id || "") ||
            messages.length === 0
          ) {
            await saveMessages?.();
          }
        },
        (_toolName, _toolId, _error) => {
          console.error("Failed to execute tool:", _error);
          toast.error("Failed to execute tool", {
            description: _error.message,
          });
        },
      );
      if (revertMode) {
        await revertMode();
      }
      setIsExecutingTools(false);
    },
    [],
  );

  const handleDismiss = async (toolPart: ToolUIPart<UITools>) => {
    toast.promise(
      addToolResult({
        toolCallId: toolPart.toolCallId!,
        output: { dismissed: true, message: SUGGESTION_DISMISSED_BY_USER },
        tool: getToolName<UITools>(toolPart),
      }),
      {
        success: "Suggestion dismissed",
      },
    );
  };
  const handleBulkDismiss = useCallback(
    async (toolParts: ToolUIPart<UITools>[]) => {
      for (const toolPart of toolParts) {
        await addToolResult({
          toolCallId: toolPart.toolCallId!,
          output: { dismissed: true, message: SUGGESTION_DISMISSED_BY_USER },
          tool: getToolName<UITools>(toolPart),
        });
      }
      toast.success("All suggestions dismissed");
    },
    [addToolResult],
  );

  const renderMessagePart = useCallback(
    (
      part: UIMessage["parts"][0],
      messageId: string,
      index: number,
      toolIndex?: number,
    ) => {
      if (part.type == "reasoning") {
        let title = "Thinking...";

        if (isToolUIPart(part)) {
          title = "Suggesting document updates";
        } else {
          //Text is markdown, Get the last heading and remove the ** markers
          title = getTitleFromReasoning(part.text);
        }

        return (
          <Reasoning
            key={`${messageId}-${index}`}
            isStreaming={!isToolUIPart(part)}
            defaultOpen={false}
          >
            <ReasoningTrigger
              className="text-xs hover:text-secondary"
              title={title}
            />
            <ReasoningContent>
              {sanitizeReasoningText(part.text)}
            </ReasoningContent>
          </Reasoning>
        );
      }

      if (part.type === "text") {
        return <Response key={`${messageId}-${index}`}>{part.text}</Response>;
      }

      if (isToolUIPart(part)) {
        // Show loader for tool calls in input-streaming state
        if (part.state === "input-streaming") {
          return <MessageLoader key={`${messageId}-${index}-tool-loader`} />;
        }
        return (
          <ToolInvocation
            key={`${messageId}-${index}`}
            toolPart={part as ToolUIPart<UITools>}
            onModeSelection={handleModeSelection}
            index={toolIndex}
            onDismiss={handleDismiss}
          />
        );
      }

      return null;
    },
    [handleModeSelection],
  );

  return (
    <>
      <Conversation className="relative w-full">
        <ConversationContent className="p-0 px-7">
          {messages.length === 0 ? (
            <MessagesEmptyState />
          ) : (
            <>
              {messages.map((message, messageIndex) => {
                if (
                  showLoader &&
                  message.role === "assistant" &&
                  !messageHasNonEmptyText(message) &&
                  !message.parts.some((part) => isToolUIPart(part))
                ) {
                  // Skip rendering empty assistant messages while showing loader
                  return null;
                }

                const isLastMessage = messageIndex === messages.length - 1;

                // Extract text content from message parts for copying
                const textContentToCopy = message.parts
                  .filter((part) => part.type === "text")
                  .map((part) => part.text)
                  .join("\n");

                // Extract citation data parts from message
                const citationParts = message.parts.filter(
                  (part) => part.type === "data-citations",
                );
                const citationData: CitationData | null =
                  citationParts.length > 0 &&
                  "data" in citationParts[citationParts.length - 1]
                    ? (
                        citationParts[
                          citationParts.length - 1
                        ] as DataUIPart<UIDataTypes>
                      ).data
                    : null;

                return (
                  <Fragment key={message.id}>
                    <Message from={message.role}>
                      <MessageContent variant="flat" className="text-xs">
                        {(() => {
                          let toolIndex = 0;

                          return message.parts.map((part, index) => {
                            if (
                              isToolUIPart(part) &&
                              part.state !== "input-streaming"
                            ) {
                              toolIndex++;

                              return renderMessagePart(
                                part,
                                message.id,
                                index,
                                toolIndex,
                              );
                            }

                            return renderMessagePart(part, message.id, index);
                          });
                        })()}
                        {status !== "streaming" && (
                          <ApplyAllTools
                            messageId={message.id}
                            parts={
                              message.parts.filter(
                                isToolUIPart,
                              ) as ToolUIPart<UITools>[]
                            }
                            saveMessages={saveMessages}
                            isLastAssistantMessage={isLastAssistantMessage}
                            key={`apply-all-${message.id}`}
                            onDismiss={handleBulkDismiss}
                            addToolResult={addToolResult}
                          />
                        )}
                      </MessageContent>
                    </Message>
                    {/* Show persisted citations from message history */}
                    {message.role === "assistant" && citationData && (
                      <Citations
                        paragraphIds={citationData.paragraphIds}
                        pdfCitations={citationData.pdfCitations}
                        context={citationData.context}
                      />
                    )}

                    {/* Show live streaming citations for the last message */}
                    {message.role === "assistant" &&
                      isLastMessage &&
                      status === "streaming" &&
                      currentCitations && (
                        <Citations
                          paragraphIds={currentCitations.paragraphIds}
                          pdfCitations={currentCitations.pdfCitations}
                          context={currentCitations.context}
                          isStreaming={true}
                        />
                      )}

                    {/* Show message actions only for the last assistant message, if the text content is not empty */}
                    {message.role === "assistant" &&
                      isLastMessage &&
                      textContentToCopy.trim() !== "" && (
                        <MessageActions textContent={textContentToCopy} />
                      )}
                  </Fragment>
                );
              })}

              {showLoader && (
                <Message from="assistant">
                  <MessageLoader message={loaderMessage} />
                </Message>
              )}
            </>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      {error && <MessageError regenerate={regenerate} />}
    </>
  );
}

export default MessageList;
