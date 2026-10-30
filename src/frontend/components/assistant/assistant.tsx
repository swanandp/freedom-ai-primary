import { useLocation, useParams, useNavigate, Location } from "react-router";
import { useSetAtom } from "jotai";
import AssistantOptions from "@frontend/components/assistant/assistant-options";
import Inputs, {
  type SubmitHandler,
} from "@frontend/components/assistant/inputs";
import Messages from "@frontend/components/assistant/messages";
import { lastAssistantRouteAtom } from "@frontend/atoms/conversations";
import { useEffect, useRef, useCallback } from "react";
import useChat from "@frontend/components/assistant/hooks/useChat";
import { hc } from "@/frontend/lib/hc";

const Assistant = () => {
  const location: Location<{ sendMessage: Parameters<SubmitHandler> }> =
    useLocation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const setLastAssistantRoute = useSetAtom(lastAssistantRouteAtom);

  const {
    messages,
    status,
    currentCitations,
    addToolResult,
    error,
    regenerate,
    handleSubmit,
  } = useChat();

  // Use ref to track the latest messages value, closures are causing issues
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const isLastAssistantMessage = (messageId: string): boolean => {
    const currentMessages = messagesRef.current;
    const lastMessage = currentMessages?.[currentMessages.length - 1];
    if (lastMessage?.role !== "assistant") {
      return false;
    }
    return lastMessage.id === messageId;
  };

  const saveMessages = useCallback(async () => {
    if (id) {
      await hc.v1.assistant.conversations[":id"].messages.$put({
        param: { id: id },
        json: {
          messages: messagesRef.current,
        },
      });
    }
  }, [id]);

  // Update the last visited assistant route when this component mounts
  useEffect(() => {
    if (id) {
      setLastAssistantRoute(`/home/assistant/conversations/${id}`);
    }
  }, [id, setLastAssistantRoute]);

  useEffect(() => {
    if (location?.state?.sendMessage) {
      handleSubmit(location.state.sendMessage[0]);
      // Clear the state to prevent resubmission on re-renders
      navigate(location.pathname, { replace: true });
    }
  }, [location?.state?.sendMessage, location.pathname, handleSubmit]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AssistantOptions hasMessages={messages.length > 0} />
      <div className="flex min-h-0 flex-1 flex-col">
        <Messages
          messages={messages}
          status={status}
          currentCitations={currentCitations}
          addToolResult={addToolResult}
          error={error}
          regenerate={regenerate}
          isLastAssistantMessage={isLastAssistantMessage}
          saveMessages={saveMessages}
        />
      </div>
      <div className="mb-2 px-7">
        <Inputs
          handleSubmit={handleSubmit}
          status={status}
          conversationId={id}
        />
      </div>
    </div>
  );
};

export default Assistant;
