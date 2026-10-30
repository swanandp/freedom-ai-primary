import { useRef, useEffect, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useInfinitePlaybookRules } from "@/frontend/hooks/playbook/useInfinitePlaybookRules";
import { PlaybookExecuteRuleListItem } from "./playbook-execute-rule-list-item";
import { PlaybookExecuteRuleListLoader } from "./playbook-execute-rule-list-loader";
import { PlaybookExecuteRuleListError } from "./playbook-execute-rule-list-error";
import { cn } from "@/frontend/lib/utils";
import { PlaybookDetails } from "@/frontend/hooks/playbook/usePlaybookRules";
import { RuleExecution } from "@prisma/client";

interface PlaybookExecuteRulesListProps {
  playbookId: string;
  executionId?: string;
  ruleExecutions?: RuleExecution[];
  className?: string;
  loading?: boolean;
  setPlaybookDetails?: (playbookDetails: PlaybookDetails) => void;
  /**
   * Whether to hide the suggestion UI for the rules, used in execution details page navigated from history
   */
  hideSuggestions?: boolean;
}

/**
 * Virtualized rules list component for playbook execution view
 * Fetches all rules and matches them with execution results
 */
const PlaybookExecuteRulesList = ({
  playbookId,
  executionId,
  ruleExecutions = [],
  className,
  loading = false,
  setPlaybookDetails,
  hideSuggestions = false,
}: PlaybookExecuteRulesListProps) => {
  const ruleListParentRef = useRef<HTMLDivElement>(null);
  const [expandedRuleIds, setExpandedRuleIds] = useState<Set<string>>(
    new Set(),
  );

  // Fetch rules with infinite scroll
  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
    isFetching,
  } = useInfinitePlaybookRules(playbookId, {
    limit: 20,
    sortBy: "order",
    sortOrder: "asc",
  });

  // Set playbook details for parent component when data is fetched
  useEffect(() => {
    if (
      setPlaybookDetails &&
      data?.pages?.[0]?.success &&
      data?.pages?.[0]?.data?.playbookDetails
    ) {
      setPlaybookDetails(data.pages?.[0]?.data?.playbookDetails);
    }
  }, [setPlaybookDetails, data]);

  // Flatten all rules from paginated data
  const rules =
    data?.pages.flatMap((page) =>
      page.success ? page.data?.items || [] : [],
    ) || [];

  // Create a map of rule executions for quick lookup
  const executionMap = new Map(
    ruleExecutions.map((exec) => [exec.ruleId, exec]),
  );

  // Virtualizer setup
  const rowVirtualizer = useVirtualizer({
    count: hasNextPage ? rules.length + 1 : rules.length,
    getScrollElement: () => ruleListParentRef.current,
    estimateSize: () => 60,
    overscan: 5,
    paddingEnd: 128,
    getItemKey: (index) =>
      index >= rules.length
        ? `loader-${index}`
        : (rules[index]?.ruleId ?? index),
  });

  const toggleRuleExpand = (ruleId: string) => {
    setExpandedRuleIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(ruleId)) {
        newSet.delete(ruleId);
      } else {
        newSet.add(ruleId);
      }
      return newSet;
    });
  };

  // Remeasure items when expansion state changes
  useEffect(() => {
    rowVirtualizer.measure();
  }, [expandedRuleIds, rowVirtualizer]);

  // Fetch next page when scrolling near the bottom
  useEffect(() => {
    const [lastItem] = [...rowVirtualizer.getVirtualItems()].reverse();

    if (!lastItem) {
      return;
    }

    if (
      lastItem.index >= rules.length - 1 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchNextPage();
    }
  }, [
    hasNextPage,
    fetchNextPage,
    rules.length,
    isFetchingNextPage,
    rowVirtualizer.getVirtualItems(),
  ]);

  // Loading state
  if (isLoading) {
    return (
      <div className={cn("h-full w-full overflow-auto px-5", className)}>
        <PlaybookExecuteRuleListLoader count={5} />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={cn("h-full w-full overflow-auto px-5", className)}>
        <PlaybookExecuteRuleListError
          message={error instanceof Error ? error.message : undefined}
          onRetry={refetch}
          isRetrying={isFetching}
        />
      </div>
    );
  }

  // Empty state - ideally this should never occur as we would not allow the user to execute a playbook with no rules
  if (rules.length === 0) {
    return (
      <div className={cn("h-full w-full overflow-auto px-5", className)}>
        <div className="flex items-center justify-center p-4">
          <span className="text-xs text-secondary">No rules found</span>
        </div>
      </div>
    );
  }

  const items = rowVirtualizer.getVirtualItems();

  return (
    <div
      ref={ruleListParentRef}
      className={cn("h-full w-full overflow-auto px-5", className)}
    >
      <div
        className="relative w-full"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
        }}
      >
        <div
          className="absolute top-0 left-0 w-full"
          style={{
            transform: `translateY(${items[0]?.start ?? 0}px)`,
          }}
        >
          {items.map((virtualRow) => {
            const isLoaderRow = virtualRow.index > rules.length - 1;
            const rule = rules[virtualRow.index];

            if (isLoaderRow) {
              return (
                <div key={virtualRow.key} className="w-full">
                  {hasNextPage && <PlaybookExecuteRuleListLoader count={1} />}
                </div>
              );
            }

            // Get execution status for this rule
            const execution = executionMap.get(rule.ruleId);

            // Merge rule with execution data
            const ruleWithExecution = {
              ruleItem: rule,
              ruleExecutionItem: execution,
            };

            const isLastRule = virtualRow.index === rules.length - 1;

            return (
              <div
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={(node) => rowVirtualizer.measureElement(node)}
                className={cn("pb-4", isLastRule && "pb-0")}
              >
                <PlaybookExecuteRuleListItem
                  rule={ruleWithExecution}
                  isExpanded={expandedRuleIds.has(rule.ruleId)}
                  onToggle={() =>
                    loading ? undefined : toggleRuleExpand(rule.ruleId)
                  }
                  loading={loading}
                  playbookId={playbookId}
                  executionId={executionId}
                  hideSuggestions={hideSuggestions}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export { PlaybookExecuteRulesList };
