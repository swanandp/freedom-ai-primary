import { useRef, useEffect, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { RuleItem } from "@/frontend/hooks/playbook/useInfinitePlaybookRules";
import { RuleListItem } from "./rule-list-item";
import { RuleListLoader } from "./rule-list-loader";
import { cn } from "@/frontend/lib/utils";
import { RuleFormCard } from "@/frontend/pages/add-rule/components/rule-form-card";
import { RuleFormData } from "@/shared/types/playbook";

interface VirtualizedRuleListProps {
  rules: RuleItem[];
  fetchNextPage: () => void;
  hasNextPage?: boolean;
  isFetchingNextPage: boolean;
  editable?: boolean;
  onEdit?: (ruleId: string) => void;
  editingRuleIds?: Set<string>;
  onCancelEdit?: (ruleId: string) => void;
  onUpdateRule?: (ruleId: string, data: RuleFormData) => void;
  onDeleteRule?: (ruleId: string) => void;
  isUpdating?: boolean;
  footer?: React.ReactNode;
  className?: string;
  gap?: number;
  paddingEnd?: number;
  playbookId: string;
}

/**
 * Virtualized rule list component with infinite scroll
 * Handles expansion state and dynamic measurement
 * @param props - The props for the virtualized rule list
 * @returns JSX element for the virtualized list
 */
const VirtualizedRuleList = ({
  rules,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  editable = false,
  onEdit,
  editingRuleIds,
  onCancelEdit,
  onUpdateRule,
  onDeleteRule,
  isUpdating,
  footer,
  className,
  gap = 4,
  paddingEnd = 16,
  playbookId,
}: VirtualizedRuleListProps) => {
  const ruleListParentRef = useRef<HTMLDivElement>(null);
  const [expandedRuleIds, setExpandedRuleIds] = useState<Set<string>>(
    new Set(),
  );

  const rowVirtualizer = useVirtualizer({
    count: hasNextPage ? rules.length + 1 : rules.length,
    getScrollElement: () => ruleListParentRef.current,
    estimateSize: () => 60,
    overscan: 5,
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
  }, [expandedRuleIds, editingRuleIds, rowVirtualizer]);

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

  // Rules list with virtualization
  const items = rowVirtualizer.getVirtualItems();

  return (
    <div
      ref={ruleListParentRef}
      className={cn("h-full w-full overflow-auto", className)}
      data-virtualized-list-scroll-container // Used to scroll to the bottom of the list
    >
      <div className="flex min-h-full flex-col">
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

              if (isLoaderRow) {
                return (
                  <div
                    key={virtualRow.key}
                    data-index={virtualRow.index}
                    ref={(node) => rowVirtualizer.measureElement(node)}
                    className="w-full"
                  >
                    {hasNextPage ? <RuleListLoader count={1} /> : null}
                  </div>
                );
              }

              const rule = rules[virtualRow.index];

              // Show RuleFormCard if this rule is being edited
              const isEditing = editingRuleIds?.has(rule.ruleId) ?? false;
              const isLastRule = virtualRow.index === rules.length - 1;
              const wrapperStyle = {
                paddingBottom: isLastRule ? 0 : gap,
              };

              if (isEditing) {
                return (
                  <div
                    key={virtualRow.key}
                    data-index={virtualRow.index}
                    ref={(node) => rowVirtualizer.measureElement(node)}
                    style={wrapperStyle}
                  >
                    <RuleFormCard
                      // Show index rather than order, as order is not guaranteed to be sequential
                      ruleNumber={virtualRow.index + 1}
                      mode="edit"
                      ruleId={rule.ruleId}
                      playbookId={playbookId}
                      defaultValues={{
                        title: rule.title,
                        startingPosition: rule.starting,
                        exampleLanguage: rule.exampleLanguage,
                        unacceptablePosition: rule.unacceptable,
                        fallbacks: rule.fallbacks,
                      }}
                      onSubmit={(data) => onUpdateRule?.(rule.ruleId, data)}
                      onDelete={() => onDeleteRule?.(rule.ruleId)}
                      onCancel={() => onCancelEdit?.(rule.ruleId)}
                      isSubmitting={isUpdating}
                    />
                  </div>
                );
              }

              return (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={(node) => rowVirtualizer.measureElement(node)}
                  style={wrapperStyle}
                >
                  <RuleListItem
                    item={virtualRow}
                    rule={rule}
                    isExpanded={expandedRuleIds.has(rule.ruleId)}
                    onToggle={() => toggleRuleExpand(rule.ruleId)}
                    editable={editable}
                    onEdit={onEdit}
                    editDisabled={!!footer} // Disable edit button if footer (new rule form card) is present
                  />
                </div>
              );
            })}
          </div>
        </div>
        {paddingEnd > 0 ? (
          <div
            aria-hidden
            className="shrink-0"
            style={{ height: paddingEnd }}
          />
        ) : null}
        {footer && <>{footer}</>}
      </div>
    </div>
  );
};

export { VirtualizedRuleList };
