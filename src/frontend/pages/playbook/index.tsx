import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { History, Plus, Search } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useSetAtom } from "jotai";
import { CreatePlaybookButton } from "./components/create-playbook-button";
import { PlaybookFilterTabs } from "@/frontend/pages/playbook/components/playbook-filter-tabs";
import { PlaybookListContent } from "./components/playbook-list-content";
import { useInfinitePlaybooks } from "@frontend/hooks/playbook/useInfinitePlaybooks";
import useDebounce from "@frontend/hooks/utils/useDebounce";
import { PlaybookFilter } from "@shared/types/playbook";
import { historyTabAtom, HistoryTab } from "@/frontend/atoms/history";

/**
 * Playbook page component
 * @returns JSX element for the playbook page
 */
const PlaybookPage = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<PlaybookFilter>("all");
  const navigate = useNavigate();
  const location = useLocation();
  const setHistoryTab = useSetAtom(historyTabAtom);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const {
    data,
    isLoading,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfinitePlaybooks({
    search: debouncedSearchQuery || undefined,
    filter,
  });

  const allPlaybooks =
    data?.pages.flatMap((page) =>
      page.success ? page.data?.items || [] : [],
    ) || [];

  const handleViewPlaybookExecutionHistory = () => {
    setHistoryTab(HistoryTab.PlaybookExecutions);
    navigate("/home/history", {
      state: {
        fromPath: `${location.pathname}${location.search}${location.hash}`,
        historySource: "playbook",
      },
    });
  };

  return (
    <>
      <div className="flex h-full min-h-0 flex-col overflow-hidden px-4 pt-3">
        {/* Heading */}
        <h1 className="text-sm font-medium text-secondary">Saved playbooks</h1>

        {/* Search and Create Playbook Button */}
        <div className="my-2 flex gap-2">
          <Input
            endIcon={Search}
            type="search"
            placeholder="Search playbook"
            className="search-clear-hidden h-7 text-xs"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
          />

          <CreatePlaybookButton
            trigger={
              <Button
                variant="outline"
                size="sm"
                className="flex h-7 items-center gap-2 border-primary-active text-2xs text-primary-active hover:text-primary-active"
              >
                <Plus size={12} />
                <span className="text-2xs font-semibold">New Playbook</span>
              </Button>
            }
          />

          {/* View Playbook Execution History Button */}
          <Button
            size="icon"
            className="h-7 border-primary-active"
            onClick={handleViewPlaybookExecutionHistory}
            aria-label="View playbook execution history"
          >
            <History size={12} />
          </Button>
        </div>

        {/* Filters (All, Private, Shared) */}
        <PlaybookFilterTabs
          value={filter}
          onValueChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "private", label: "Private" },
            { value: "shared", label: "Shared" },
          ]}
          className="my-5 text-xs"
        />

        {/* Playbooks List */}
        <div className="min-h-0 flex-1">
          <PlaybookListContent
            isLoading={isLoading}
            error={error}
            playbooks={allPlaybooks}
            searchQuery={debouncedSearchQuery}
            onRetry={refetch}
            isRetrying={isFetching}
            fetchNextPage={fetchNextPage}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
          />
        </div>
      </div>
    </>
  );
};

export { PlaybookPage };
