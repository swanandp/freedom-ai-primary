import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/frontend/lib/utils";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/frontend/components/ui/collapsible";
import { Spinner } from "@frontend/components/ui/spinner";
import { PlaybookExecuteRuleReasoning } from "./playbook-execute-rule-reasoning";
import { RuleItem } from "@/frontend/hooks/playbook";
import { RuleExecution } from "@prisma/client";
import { useMemo } from "react";
import {
  PlaybookExecuteRuleSuggestion,
  ToolCallWithStatus,
} from "./playbook-execute-rule-suggestion";
import { getRuleStatusIndicatorClasses } from "@/frontend/lib/playbook-utils";

interface Rule {
  ruleItem: RuleItem;
  ruleExecutionItem: RuleExecution | undefined;
}

interface PlaybookExecuteRuleListItemProps {
  rule: Rule;
  isExpanded: boolean;
  onToggle: () => void;
  loading?: boolean;
  playbookId: string;
  executionId?: string;
  /**
   * Whether to hide the suggestion UI for the rule, used in execution details page navigated from history
   */
  hideSuggestions?: boolean;
}

/**
 * Rule list item component for playbook execution view
 * Shows colored position indicator based on execution result
 */
const PlaybookExecuteRuleListItem = ({
  rule,
  isExpanded,
  onToggle,
  loading = false,
  playbookId,
  executionId,
  hideSuggestions = false,
}: PlaybookExecuteRuleListItemProps) => {
  const { title } = rule.ruleItem;
  const { reasoning, status, toolCalls } = rule.ruleExecutionItem || {};

  // Show suggestions when:
  // 1. Status is unacceptable/fallback AND not hiding suggestions (active execution)
  // 2. OR when there are tool calls (history view)
  const shouldShowSuggestion = useMemo(() => {
    const hasToolCalls =
      toolCalls && Array.isArray(toolCalls) && toolCalls.length > 0;
    return (
      ((status === "unacceptable" || status === "fallback") &&
        !hideSuggestions) ||
      (hasToolCalls && !hideSuggestions)
    );
  }, [status, hideSuggestions, toolCalls]);

  return (
    <Collapsible open={isExpanded} onOpenChange={onToggle}>
      <CollapsibleTrigger asChild>
        <div
          className={cn(
            "cursor-pointer rounded-md border-[0.5px] border-border-subtle bg-block-bg p-3 drop-shadow-xs select-none",
            isExpanded && "rounded-b-none border-b-0 drop-shadow-none",
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {/* Position indicator circle */}
              {loading ? (
                <Spinner className="size-3 shrink-0 text-tertiary" />
              ) : (
                <div
                  className={cn(
                    "size-3 shrink-0 rounded-full",
                    getRuleStatusIndicatorClasses(status),
                  )}
                />
              )}

              {/* Rule Title */}
              <span className="text-xs text-primary">{title}</span>
            </div>

            <div className="flex items-center gap-2">
              {/* Chevron */}
              {isExpanded ? (
                <ChevronUp size={12} className="text-secondary" />
              ) : (
                <ChevronDown size={12} className="text-secondary" />
              )}
            </div>
          </div>
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent>
        {/* Reasonong Collapsible Content */}
        {reasoning && (
          <div
            className={cn(
              "rounded-b-md border-x border-t-0 border-b border-border-subtle bg-block-bg",
              shouldShowSuggestion && "rounded-b-none border-b-0",
            )}
          >
            <PlaybookExecuteRuleReasoning
              reasoning={reasoning}
              status={status}
            />
          </div>
        )}

        {/* Suggestion Collapsible Content */}
        {shouldShowSuggestion && (
          <div className="rounded-b-md border-x border-t-0 border-b border-border-subtle bg-block-bg">
            <PlaybookExecuteRuleSuggestion
              matchedPosition={rule.ruleExecutionItem?.matchedPosition}
              playbookId={playbookId}
              ruleId={rule.ruleItem.ruleId}
              executionId={executionId}
              existingToolCalls={
                toolCalls
                  ? (toolCalls as unknown as ToolCallWithStatus[])
                  : undefined
              }
            />
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
};

export { PlaybookExecuteRuleListItem };
