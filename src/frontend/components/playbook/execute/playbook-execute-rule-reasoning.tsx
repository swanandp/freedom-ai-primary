import { useState } from "react";
import { ArrowRight, ArrowUp } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@frontend/components/ui/collapsible";
import { cn } from "@frontend/lib/utils";

interface PlaybookExecuteRuleReasoningProps {
  reasoning: string;
  status?: string;
}

/**
 * Get badge styling based on position
 * @param status - The status for the badge
 * @returns The class name for the badge
 */
const getReasoningPositionBadgeClasses = (status: string) => {
  switch (status) {
    case "starting":
      return "bg-green-50 border-[0.36px] border-green-100 text-green-900";
    case "unacceptable":
      return "bg-red-50 border-[0.36px] border-red-100 text-red-900";
    case "fallback":
      return "bg-orange-50 border-[0.36px] border-orange-100 text-orange-900";
    default:
      return "bg-gray-50 border-[0.36px] border-gray-100 text-gray-900";
  }
};

/**
 * Component for displaying reasoning for a rule
 * @param reasoning - The reasoning for the rule
 * @param status - The status for the rule
 * @returns JSX element for reasoning
 */
export const PlaybookExecuteRuleReasoning = ({
  reasoning,
  status,
}: PlaybookExecuteRuleReasoningProps) => {
  const [isReasoningExpanded, setIsReasoningExpanded] = useState(false);

  return (
    <Collapsible
      open={isReasoningExpanded}
      onOpenChange={setIsReasoningExpanded}
      className="border-t-[0.5px] border-border-subtle"
    >
      <CollapsibleTrigger asChild>
        <div className="flex cursor-pointer items-center justify-between gap-2 p-4 select-none">
          <span className="text-xs text-primary">Reasoning</span>
          {isReasoningExpanded ? (
            <ArrowUp size={12} className="text-secondary" />
          ) : (
            <ArrowRight size={12} className="text-secondary" />
          )}
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent className="px-4 pb-4">
        {/* Position badge */}
        {status && (
          <div className="mb-2">
            <span
              className={cn(
                "inline-flex items-center rounded-sm px-2.5 py-1 text-2xs font-medium",
                getReasoningPositionBadgeClasses(status),
              )}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)} position
            </span>
          </div>
        )}

        {/* Reasoning text */}
        <div className="text-xs text-primary">{reasoning}</div>
      </CollapsibleContent>
    </Collapsible>
  );
};
