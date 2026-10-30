import { useInfinitePlaybookRules } from "@/frontend/hooks/playbook/useInfinitePlaybookRules";
import { VirtualizedRuleList } from "./virtualised-rule-list";
import { RuleListLoader } from "./rule-list-loader";
import { RuleListError } from "./rule-list-error";
import { RuleListEmpty } from "./rule-list-empty";
import { RuleListNoResults } from "./rule-list-no-results";
import { RuleFormData } from "@/shared/types/playbook";
import { PlaybookDetails } from "@/frontend/hooks/playbook/usePlaybookRules";
import { useEffect } from "react";

interface RuleListContentProps {
  playbookId: string;
  searchQuery?: string;
  limit?: number;
  onCreateRule: () => void;
  editable?: boolean;
  onEdit?: (ruleId: string) => void;
  editingRuleIds?: Set<string>;
  onCancelEdit?: (ruleId: string) => void;
  onUpdateRule?: (ruleId: string, data: RuleFormData) => void;
  onDeleteRule?: (ruleId: string) => void;
  isUpdating?: boolean;
  footer?: React.ReactNode | ((ruleCount: number) => React.ReactNode);
  className?: string;
  gap?: number;
  paddingEnd?: number;
  setPlaybookDetails?: (playbookDetails: PlaybookDetails) => void;
}

/**
 * Component that handles all the conditional rendering logic for the rule list
 * @param props - The props for the rule list content
 * @returns JSX element for the appropriate list state
 */
const RuleListContent = ({
  playbookId,
  searchQuery,
  limit = 10,
  onCreateRule,
  editable = false,
  onEdit,
  editingRuleIds,
  onCancelEdit,
  onUpdateRule,
  onDeleteRule,
  isUpdating,
  footer,
  className,
  gap,
  paddingEnd = 16,
  setPlaybookDetails,
}: RuleListContentProps) => {
  // Fetch rules with infinite scroll
  const {
    data,
    isLoading,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfinitePlaybookRules(playbookId, {
    search: searchQuery,
    limit,
  });

  const firstPage = data?.pages?.[0];

  // Set playbook details for parent component when data is fetched
  useEffect(() => {
    if (
      setPlaybookDetails &&
      firstPage?.success &&
      firstPage?.data?.playbookDetails
    ) {
      setPlaybookDetails(firstPage.data.playbookDetails);
    }
  }, [setPlaybookDetails, firstPage]);

  // Flatten all rules from paginated data
  const rules =
    data?.pages.flatMap((page) =>
      page.success ? page.data?.items || [] : [],
    ) || [];

  // Loading state
  if (isLoading) {
    return (
      <div className="h-full w-full overflow-auto">
        <RuleListLoader count={4} />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="h-full w-full overflow-auto">
        <RuleListError
          message={
            error instanceof Error ? error.message : "Failed to load rules"
          }
          onRetry={refetch}
          isRetrying={isFetching}
        />
      </div>
    );
  }

  // The backend returns HTTP 200 with success=false when lookups fail; show error UI instead of empty state to avoid misleading "no rules" view.
  if (firstPage && !firstPage.success) {
    return (
      <div className="h-full w-full overflow-auto">
        <RuleListError
          message={firstPage.message ?? "Failed to load rules"}
          onRetry={refetch}
          isRetrying={isFetching}
        />
      </div>
    );
  }

  // No search results state - check this first before empty state
  if (rules.length === 0 && searchQuery?.trim()) {
    return (
      <div className="h-full w-full overflow-auto">
        <RuleListNoResults onCreateRule={onCreateRule} />
      </div>
    );
  }

  // Empty rules state - show footer if provided, otherwise show empty state
  if (rules.length === 0) {
    // This fixes the issue where empty state is shown if there are no rules, but ideally we show the rule form card instead
    if (footer) {
      return (
        <div className="h-full w-full overflow-auto px-5">
          {typeof footer === "function" ? footer(0) : footer}
        </div>
      );
    }

    return (
      <div className="h-full w-full overflow-auto px-5">
        <RuleListEmpty onAddRule={onCreateRule} />
      </div>
    );
  }

  // Rules list with virtualization
  return (
    <VirtualizedRuleList
      rules={rules}
      fetchNextPage={fetchNextPage}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      editable={editable}
      onEdit={onEdit}
      editingRuleIds={editingRuleIds}
      onCancelEdit={onCancelEdit}
      onUpdateRule={onUpdateRule}
      onDeleteRule={onDeleteRule}
      isUpdating={isUpdating}
      footer={typeof footer === "function" ? footer(rules.length) : footer}
      className={className}
      gap={gap}
      paddingEnd={paddingEnd}
      playbookId={playbookId}
    />
  );
};

export { RuleListContent };
