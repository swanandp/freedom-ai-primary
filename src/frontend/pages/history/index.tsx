import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/frontend/components/ui/tabs";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { AssistantHistoryContent } from "./components/assistant-history-content";
import { PlaybookExecutionHistoryContent } from "./components/playbook-execution-history-content";
import { useAtom } from "jotai";
import { historyTabAtom, HistoryTab } from "@/frontend/atoms/history";

interface HistoryLocationState {
  fromPath?: string;
  historySource?: "assistant" | "playbook";
}

/**
 * History page which displays the infinite history of conversations and playbook runs
 */
const HistoryPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as HistoryLocationState | undefined;
  const fromPath = locationState?.fromPath;
  const historySource = locationState?.historySource;

  const [activeHistoryTab, setActiveHistoryTab] = useAtom(historyTabAtom);

  useEffect(() => {
    if (historySource === "playbook") {
      setActiveHistoryTab(HistoryTab.PlaybookExecutions);
    }
  }, [historySource, setActiveHistoryTab]);

  const handleBack = () => {
    if (fromPath) {
      navigate(fromPath, { replace: true });
      return;
    }

    navigate(-1);
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-start gap-1 px-5 py-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleBack}
          className="mr-2 size-4 hover:bg-transparent"
        >
          <ArrowLeft size={16} color="var(--primary)" />
        </Button>
        <div className="text-sm font-medium text-primary">History</div>
      </div>

      {/* Tabs - Conversations and Playbook runs */}
      <Tabs
        value={activeHistoryTab}
        onValueChange={(value) => setActiveHistoryTab(value as HistoryTab)}
        className="flex min-h-0 flex-1 flex-col px-5"
      >
        <TabsList className="mx-auto mb-2">
          <TabsTrigger value={HistoryTab.Assistant}>Assistant</TabsTrigger>
          <TabsTrigger value={HistoryTab.PlaybookExecutions}>
            Playbook Executions
          </TabsTrigger>
        </TabsList>

        {/* Assistant History Content */}
        <TabsContent
          value={HistoryTab.Assistant}
          className="flex min-h-0 flex-1 flex-col"
        >
          <AssistantHistoryContent />
        </TabsContent>

        {/* Playbook Execution History Content */}
        <TabsContent
          value={HistoryTab.PlaybookExecutions}
          className="flex min-h-0 flex-1 flex-col"
        >
          <PlaybookExecutionHistoryContent />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export { HistoryPage };
