import { HistoryTab, historyTabAtom } from "@/frontend/atoms/history";
import { useAtomValue } from "jotai";
import { SearchX } from "lucide-react";

interface HistoryListNoResultsProps {
  searchQuery: string;
}

/**
 * Component displayed when search returns no results
 * @param searchQuery - The current search query that returned no results
 * @returns JSX element for no search results state
 */
const HistoryListNoResults = ({ searchQuery }: HistoryListNoResultsProps) => {
  const activeHistoryTab = useAtomValue(historyTabAtom);

  return (
    <div className="flex h-[calc(100vh-350px)] items-center justify-center px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-elevated-subtle">
          <SearchX size={20} className="text-neutral-mid" />
        </div>

        <div className="space-y-2">
          <div className="text-sm font-medium text-primary">
            No{" "}
            {activeHistoryTab === HistoryTab.Assistant
              ? "conversations"
              : "playbook executions"}{" "}
            found
          </div>
          <div className="max-w-xs text-xs text-neutral-mid">
            No{" "}
            {activeHistoryTab === HistoryTab.Assistant
              ? "conversations"
              : "playbook executions"}{" "}
            match "{searchQuery}". Try searching with different keywords.
          </div>
        </div>
      </div>
    </div>
  );
};

export { HistoryListNoResults };
