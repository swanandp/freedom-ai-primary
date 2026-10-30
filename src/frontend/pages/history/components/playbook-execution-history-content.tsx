import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/frontend/components/ui/input";
import { Search } from "lucide-react";
import useDebounce from "@frontend/hooks/utils/useDebounce";
import { useInfinitePlaybookExecutions } from "@/frontend/hooks/playbook/useInfinitePlaybookExecutions";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useAtomValue, useSetAtom } from "jotai";
import { uniqueDocumentIdAtom } from "@/frontend/atoms/document";
import { HistoryListLoader } from "./history-list-loader";
import { HistoryListError } from "./history-list-error";
import { HistoryListEmpty } from "./history-list-empty";
import { HistoryListNoResults } from "./history-list-no-results";
import { useNavigate } from "react-router";
import { modeAtom, Mode } from "@/frontend/atoms/modes";
import { PlaybookExecutionDeleteHistoryDialog } from "./playbook-execution-delete-history-dialog";
import type { PlaybookExecutionHistoryItem } from "@/frontend/hooks/playbook/useInfinitePlaybookExecutions";
import { PlaybookExecutionHistoryListItem } from "./playbook-execution-history-list-item";

/**
 * Component displayed when the user wants to view the history of playbook executions
 */
const PlaybookExecutionHistoryContent = () => {
  const navigate = useNavigate();
  const setMode = useSetAtom(modeAtom);

  const [searchQuery, setSearchQuery] = useState("");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedExecution, setSelectedExecution] =
    useState<PlaybookExecutionHistoryItem | null>(null);

  const documentId = useAtomValue(uniqueDocumentIdAtom);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Fetch playbook executions with infinite scroll
  const {
    data,
    isLoading,
    isFetching,
    isFetchingNextPage,
    fetchNextPage,
    hasNextPage,
    refetch,
    status,
    error,
  } = useInfinitePlaybookExecutions({
    documentId: documentId || "",
    search: debouncedSearchQuery || undefined,
    enabled: !!documentId,
  });

  // Flatten all executions from paginated data
  const executions = useMemo<PlaybookExecutionHistoryItem[]>(() => {
    if (!data?.pages?.length) {
      return [];
    }

    return data.pages.flatMap((page) => {
      if (!page?.success) {
        return [];
      }

      return page.data?.executions ?? [];
    });
  }, [data]);

  const historyListParentRef = useRef<HTMLDivElement>(null);

  // Virtualizer setup
  const rowVirtualizer = useVirtualizer({
    count: hasNextPage ? executions.length + 1 : executions.length,
    getScrollElement: () => historyListParentRef.current,
    estimateSize: () => 48,
    overscan: 5,
    gap: 12,
    paddingEnd: 128,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();

  // Fetch next page when scrolling near the bottom
  useEffect(() => {
    const [lastItem] = [...virtualItems].reverse();

    if (!lastItem) {
      return;
    }

    if (
      lastItem.index >= executions.length - 1 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchNextPage();
    }
  }, [
    executions.length,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    virtualItems,
  ]);

  const errorState =
    status === "error" && executions.length === 0 ? error : null;

  // Handle item click - navigate to the playbook execution details page
  const handleItemClick = useCallback(
    (execution: PlaybookExecutionHistoryItem) => {
      setMode(Mode.PLAYBOOK);
      navigate(`/home/playbook/executions/${execution.executionId}`, {
        state: {
          playbookId: execution.playbookId,
          executionId: execution.executionId,
        },
      });
    },
    [setMode, navigate],
  );

  // Handle delete request - open the delete dialog
  const handleDeleteRequest = useCallback(
    (execution: PlaybookExecutionHistoryItem) => {
      setSelectedExecution(execution);
      setIsDeleteDialogOpen(true);
    },
    [],
  );

  // Render the list of playbook executions
  const renderList = () => {
    // Loading state
    if (isLoading) {
      return (
        <div ref={historyListParentRef} className="h-full w-full overflow-auto">
          <HistoryListLoader count={8} />
        </div>
      );
    }

    // Error state
    if (errorState) {
      return (
        <div ref={historyListParentRef} className="h-full w-full overflow-auto">
          <HistoryListError
            message={
              errorState instanceof Error
                ? errorState.message
                : "Failed to load history"
            }
            onRetry={refetch}
            isRetrying={isFetching}
          />
        </div>
      );
    }

    // No search results state - check this first before empty state
    if (executions.length === 0 && debouncedSearchQuery.trim()) {
      return (
        <div ref={historyListParentRef} className="h-full w-full overflow-auto">
          <HistoryListNoResults searchQuery={debouncedSearchQuery} />
        </div>
      );
    }

    // Empty list state
    if (executions.length === 0) {
      return (
        <div ref={historyListParentRef} className="h-full w-full overflow-auto">
          <HistoryListEmpty />
        </div>
      );
    }

    // List with virtualization
    return (
      <div ref={historyListParentRef} className="h-full w-full overflow-auto">
        <div
          className="relative w-full"
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
          }}
        >
          {virtualItems.map((virtualRow) => {
            const isLoaderRow = virtualRow.index > executions.length - 1;

            if (isLoaderRow) {
              return (
                <div
                  key="loader"
                  className="absolute top-0 left-0 w-full"
                  style={{
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  {hasNextPage ? <HistoryListLoader count={1} /> : null}
                </div>
              );
            }

            const execution = executions[virtualRow.index];

            return (
              <PlaybookExecutionHistoryListItem
                key={`execution:${execution.executionId}`}
                execution={execution}
                height={virtualRow.size}
                transform={`translateY(${virtualRow.start}px)`}
                onItemClick={handleItemClick}
                onDeleteRequest={handleDeleteRequest}
              />
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Search input */}
      <Input
        endIcon={Search}
        type="search"
        placeholder="Search playbook runs"
        className="search-clear-hidden h-7 text-xs"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
      />

      {/* List with virtualization */}
      <div className="min-h-0 flex-1 pt-2">{renderList()}</div>

      {/* Delete dialog */}
      <PlaybookExecutionDeleteHistoryDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        execution={
          selectedExecution
            ? {
                id: selectedExecution.executionId,
                title: selectedExecution.playbookTitle || "Untitled playbook",
              }
            : null
        }
      />
    </div>
  );
};

export { PlaybookExecutionHistoryContent };
