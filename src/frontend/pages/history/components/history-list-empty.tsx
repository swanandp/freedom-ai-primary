import { Button } from "@/frontend/components/ui/button";
import { MessageSquareIcon, Plus } from "lucide-react";
import { useNavigate } from "react-router";
import { Mode, modeAtom } from "@/frontend/atoms/modes";
import { useAtomValue, useSetAtom } from "jotai";
import { HistoryTab, historyTabAtom } from "@/frontend/atoms/history";

/**
 * Component displayed when the history list is empty
 *
 */
const HistoryListEmpty = () => {
  const navigate = useNavigate();
  const setMode = useSetAtom(modeAtom);

  const activeHistoryTab = useAtomValue(historyTabAtom);

  const handleCreateConversation = () => {
    navigate("/home/assistant/conversations/new");
  };

  const handleCreatePlaybookExecution = () => {
    setMode(Mode.PLAYBOOK);
    navigate("/home/playbook");
  };

  return (
    <div className="flex h-[calc(100vh-350px)] items-center justify-center px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-elevated-subtle">
          <MessageSquareIcon size={20} className="text-neutral-mid" />
        </div>

        <div className="space-y-2">
          <div className="text-sm font-medium text-primary">
            Your{" "}
            {activeHistoryTab === HistoryTab.Assistant
              ? "conversation"
              : "playbook execution"}{" "}
            history is empty
          </div>
          <div className="max-w-xs text-xs text-neutral-mid">
            {activeHistoryTab === HistoryTab.Assistant
              ? "Start your first conversation with Freedom AI to see it appear here"
              : "Run a playbook to see it appear here"}
          </div>
        </div>

        <Button
          variant="default"
          size="sm"
          onClick={
            activeHistoryTab === HistoryTab.Assistant
              ? handleCreateConversation
              : handleCreatePlaybookExecution
          }
          className="flex items-center gap-2 text-xs"
        >
          <Plus size={12} />
          {activeHistoryTab === HistoryTab.Assistant
            ? "Start New Conversation"
            : "Start New Playbook Execution"}
        </Button>
      </div>
    </div>
  );
};

export { HistoryListEmpty };
