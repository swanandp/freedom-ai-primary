import { useRef, useEffect } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { PlaybookItem } from "@/frontend/hooks/playbook/useInfinitePlaybooks";
import { PlaybookListItem } from "./playbook-list-item";
import { PlaybookListLoader } from "./playbook-list-loader";
import { PlaybookListError } from "./playbook-list-error";
import { PlaybookListEmpty } from "./playbook-list-empty";
import { PlaybookListNoResults } from "./playbook-list-no-results";

interface PlaybookListContentProps {
  isLoading: boolean;
  error: unknown;
  playbooks: PlaybookItem[];
  searchQuery: string;
  onRetry: () => void;
  isRetrying: boolean;
  fetchNextPage: () => void;
  hasNextPage?: boolean;
  isFetchingNextPage: boolean;
}

/**
 * Component that handles all the conditional rendering logic for the playbook list
 * @param props - The props for the playbook list content
 * @returns JSX element for the appropriate list state
 */
const PlaybookListContent = ({
  isLoading,
  error,
  playbooks,
  searchQuery,
  onRetry,
  isRetrying,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
}: PlaybookListContentProps) => {
  const playbookListParentRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: hasNextPage ? playbooks.length + 1 : playbooks.length,
    getScrollElement: () => playbookListParentRef.current,
    estimateSize: () => 85,
    overscan: 3,
    gap: 24,
    paddingEnd: 128,
  });

  // Fetch next page when scrolling near the bottom
  useEffect(() => {
    const [lastItem] = [...rowVirtualizer.getVirtualItems()].reverse();

    if (!lastItem) {
      return;
    }

    if (
      lastItem.index >= playbooks.length - 1 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchNextPage();
    }
  }, [
    hasNextPage,
    fetchNextPage,
    playbooks.length,
    isFetchingNextPage,
    rowVirtualizer.getVirtualItems(),
  ]);

  // Loading state
  if (isLoading) {
    return (
      <div ref={playbookListParentRef} className="h-full w-full overflow-auto">
        <PlaybookListLoader count={4} />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div ref={playbookListParentRef} className="h-full w-full overflow-auto">
        <PlaybookListError
          message={
            error instanceof Error ? error.message : "Failed to load playbooks"
          }
          onRetry={onRetry}
          isRetrying={isRetrying}
        />
      </div>
    );
  }

  // No search results state - check this first before empty state
  if (playbooks.length === 0 && searchQuery.trim()) {
    return (
      <div ref={playbookListParentRef} className="h-full w-full overflow-auto">
        <PlaybookListNoResults />
      </div>
    );
  }

  // Empty playbooks state
  if (playbooks.length === 0) {
    return (
      <div
        ref={playbookListParentRef}
        className="h-full w-full overflow-auto px-5"
      >
        <PlaybookListEmpty />
      </div>
    );
  }

  // Playbooks list with virtualization
  return (
    <div ref={playbookListParentRef} className="h-full w-full overflow-auto">
      <div
        className="relative w-full"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
        }}
      >
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const isLoaderRow = virtualRow.index > playbooks.length - 1;
          const playbook = playbooks[virtualRow.index];

          if (isLoaderRow) {
            return (
              <div
                key="loader"
                className="absolute top-0 left-0 w-full"
                style={{
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                {hasNextPage ? <PlaybookListLoader count={1} /> : null}
              </div>
            );
          }

          return (
            <PlaybookListItem
              key={playbook.playbookId}
              item={virtualRow}
              playbook={playbook}
            />
          );
        })}
      </div>
    </div>
  );
};

export { PlaybookListContent };
