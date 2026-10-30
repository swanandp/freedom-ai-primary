import { VirtualItem } from "@tanstack/react-virtual";
import { ChevronDown, ChevronUp, PencilLine } from "lucide-react";
import { RuleItem } from "@/frontend/hooks/playbook/useInfinitePlaybookRules";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/frontend/components/ui/tabs";
import { Button } from "@/frontend/components/ui/button";
import { cn } from "@/frontend/lib/utils";
import { getRuleStatusIndicatorClasses } from "@/frontend/lib/playbook-utils";

interface RuleListItemProps {
  item: VirtualItem;
  rule: RuleItem;
  isExpanded: boolean;
  onToggle: () => void;
  editable?: boolean;
  onEdit?: (ruleId: string) => void;
  editDisabled?: boolean;
}

/**
 * Component displayed for each rule in the list
 * @param item - The virtual item
 * @param rule - The rule
 * @param isExpanded - Whether the rule is expanded
 * @param onToggle - Callback to toggle expansion
 * @param editable - Whether to show edit button
 * @param onEdit - Callback when edit button is clicked
 * @param editDisabled - Whether to disable the edit button
 * @returns JSX element for the rule list item
 */
const RuleListItem = ({
  rule,
  isExpanded,
  onToggle,
  editable = false,
  onEdit,
  editDisabled = false,
  item,
}: RuleListItemProps) => {
  // Determine which tabs to show based on available content
  const hasFallbacks = rule.fallbacks && rule.fallbacks.length > 0;
  const fallbackTabs = hasFallbacks
    ? rule.fallbacks.map((_, index) => `fallback${index + 1}`)
    : [];
  const hasUnacceptable = rule.unacceptable && rule.unacceptable.length > 0;
  const unacceptableTabs = hasUnacceptable ? ["unacceptable"] : [];

  return (
    <div className="flex flex-col">
      <div
        className={cn(
          "cursor-pointer rounded-md border border-border-subtle bg-block-bg p-2.5 drop-shadow-xs select-none",
          isExpanded && "rounded-b-none border-b-0 drop-shadow-none",
        )}
        onClick={onToggle}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {/* Rule Number - Show index rather than order, as order is not guaranteed to be sequential */}
            <span className="text-xs font-medium text-primary">
              {String(item.index + 1).padStart(2, "0")}
            </span>

            {/* Rule Title */}
            <span className="text-xs text-primary">{rule.title}</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Chevron */}
            {isExpanded ? (
              <ChevronUp size={12} className="text-secondary" />
            ) : (
              <ChevronDown size={12} className="text-secondary" />
            )}

            {/* Edit Button (only when editable) */}
            {editable && onEdit && (
              <Button
                variant="ghost"
                size="icon"
                className="size-3 cursor-pointer hover:bg-transparent"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(rule.ruleId);
                }}
                disabled={editDisabled}
              >
                <PencilLine className="size-3 text-secondary" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="rounded-b-md border-x border-t-0 border-b border-border-subtle bg-block-bg px-4 pb-4 drop-shadow-xs">
          <Tabs defaultValue="starting">
            <div className="scrollbar-hidden overflow-x-auto">
              <TabsList className="bg-transparent">
                <StyledTabsTrigger value="starting">Starting</StyledTabsTrigger>
                {fallbackTabs.map((tab, index) => (
                  <StyledTabsTrigger key={tab} value={tab}>
                    Fallback {String(index + 1).padStart(2, "0")}
                  </StyledTabsTrigger>
                ))}
                {unacceptableTabs.map((tab) => (
                  <StyledTabsTrigger key={tab} value={tab}>
                    Unacceptable
                  </StyledTabsTrigger>
                ))}
              </TabsList>
            </div>

            <TabsContent value="starting">
              <div className="text-xs text-secondary">
                <p>{rule.starting}</p>
              </div>
            </TabsContent>

            {fallbackTabs.map((tab, index) => (
              <TabsContent key={tab} value={tab}>
                <div className="text-xs text-secondary">
                  <p>{rule.fallbacks[index].text}</p>
                </div>
              </TabsContent>
            ))}

            {unacceptableTabs.map((tab) => (
              <TabsContent key={tab} value={tab}>
                <div className="text-xs text-secondary">
                  <p>{rule.unacceptable}</p>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      )}
    </div>
  );
};

/**
 * Styled TabsTrigger component with indicator dot
 */
const StyledTabsTrigger = ({
  value,
  children,
}: {
  value: string;
  children: React.ReactNode;
}) => {
  return (
    <TabsTrigger
      value={value}
      className="rounded-none rounded-t-sm border-0 border-b-[3px] border-border-subtle px-3 py-2 text-2xs font-medium text-secondary shadow-none hover:bg-back-bg2 data-[state=active]:border-b-[3px] data-[state=active]:border-primary-active data-[state=active]:font-semibold data-[state=active]:text-primary-active data-[state=active]:shadow-none hover:data-[state=active]:bg-back-bg2"
    >
      <div
        className={cn(
          "mr-2 size-2 rounded-full",
          getRuleStatusIndicatorClasses(value),
        )}
      />
      {children}
    </TabsTrigger>
  );
};

export { RuleListItem };
