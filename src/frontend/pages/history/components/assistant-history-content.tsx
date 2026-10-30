import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/frontend/components/ui/input";
import { Search } from "lucide-react";
import useDebounce from "@frontend/hooks/utils/useDebounce";
import useInfiniteConversations from "@/frontend/hooks/conversations/useInfiniteConversations";
import { useAtomValue, useSetAtom } from "jotai";
import { uniqueDocumentIdAtom } from "@/frontend/atoms/document";
import { useVirtualizer } from "@tanstack/react-virtual";
import { HistoryListLoader } from "./history-list-loader";
import { HistoryListError } from "./history-list-error";
import { HistoryListEmpty } from "./history-list-empty";
import { HistoryListNoResults } from "./history-list-no-results";
import { useNavigate } from "react-router";
import { modeAtom, Mode } from "@/frontend/atoms/modes";
import { AssistantDeleteHistoryDialog } from "./assistant-delete-history-dialog";
import type { Conversation } from "@prisma/client";
import { AssistantHistoryListItem } from "./assistant-history-list-item";

/**
 * Component for displaying the infinite history of assistant conversations
 */
const AssistantHistoryContent = () => {
  const navigate = useNavigate();
  const setMode = useSetAtom(modeAtom);
  const documentId = useAtomValue(uniqueDocumentIdAtom);

  const [searchQuery, setSearchQuery] = useState("");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedConversation, setSelectedConversation] =
    useState<Conversation | null>(null);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const queryOptions = documentId
    ? {
        documentId,
        search: debouncedSearchQuery || undefined,
      }
    : undefined;

  // Fetch conversations with infinite scroll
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
  } = useInfiniteConversations(queryOptions);

  // Flatten all conversations from paginated data
  const conversations = useMemo<Conversation[]>(() => {
    if (!data?.pages?.length) {
      return [];
    }

    return data.pages.flatMap((page) => {
      if (!page?.success) {
        return [];
      }

      return page.data?.conversations ?? [];
    });
  }, [data]);

  const historyListParentRef = useRef<HTMLDivElement>(null);

  // Virtualizer setup
  const rowVirtualizer = useVirtualizer({
    count: hasNextPage ? conversations.length + 1 : conversations.length,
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
      lastItem.index >= conversations.length - 1 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchNextPage();
    }
  }, [
    conversations.length,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    virtualItems,
  ]);

  const errorState =
    status === "error" && conversations.length === 0 ? error : null;

  // Handle item click - navigate to the conversation details page
  const handleItemClick = useCallback(
    (conversation: Conversation) => {
      setMode(Mode.ASSISTANT);
      navigate(`/home/assistant/conversations/${conversation.id}`);
    },
    [setMode, navigate],
  );

  // Handle delete request - open the delete dialog
  const handleDeleteRequest = useCallback((conversation: Conversation) => {
    setSelectedConversation(conversation);
    setIsDeleteDialogOpen(true);
  }, []);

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
    if (conversations.length === 0 && debouncedSearchQuery.trim()) {
      return (
        <div ref={historyListParentRef} className="h-full w-full overflow-auto">
          <HistoryListNoResults searchQuery={debouncedSearchQuery} />
        </div>
      );
    }

    // Empty list state
    if (conversations.length === 0) {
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
            const isLoaderRow = virtualRow.index > conversations.length - 1;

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

            const conversation = conversations[virtualRow.index];

            return (
              <AssistantHistoryListItem
                key={`conversation:${conversation.id}`}
                conversation={conversation}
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
        placeholder="Search conversations"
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
      <AssistantDeleteHistoryDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        conversation={
          selectedConversation
            ? {
                id: selectedConversation.id,
                title: selectedConversation.title || "New conversation",
              }
            : null
        }
      />
    </div>
  );
};

export { AssistantHistoryContent };
