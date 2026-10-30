import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { ToolsUsedTable } from "./tools-used-table";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@frontend/components/ui/collapsible";

interface CategoryResultItemProps {
  result: any;
  executedTools: Set<string>;
  onToolExecuted: (toolId: string) => void;
}

export const CategoryResultItem = ({
  result,
  executedTools,
  onToolExecuted,
}: CategoryResultItemProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-lg border-[0.5px] border-border-strong bg-block-bg px-3 py-2">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger className="w-full cursor-pointer">
          <div className="flex flex-col justify-between gap-1.5">
            <div className="flex w-full items-center justify-between gap-2">
              <h3 className="text-left text-sm font-medium text-secondary">
                {result.ruleTitle}
              </h3>
              <div className="flex h-5 w-5 items-center justify-center">
                {isOpen ? (
                  <ChevronDown className="size-3.5 text-secondary" />
                ) : (
                  <ChevronRight className="size-3.5 text-secondary" />
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <span className="text-2xs text-tertiary">
                {result.result?.toolsUsed?.length || 0}{" "}
                {result.result?.toolsUsed?.length === 1 ? "Error" : "Errors"}
              </span>
            </div>
          </div>
        </CollapsibleTrigger>

        <CollapsibleContent className="pt-4">
          {result.status === "completed" ? (
            <ToolsUsedTable
              tools={result.result.toolsUsed}
              ruleId={result.ruleId}
              ruleSlug={result.ruleSlug}
              executedTools={executedTools}
              onToolExecuted={onToolExecuted}
            />
          ) : (
            <div className="pt-4 text-xs text-red-600">
              <strong>Error:</strong> {result.error || "Unknown error occurred"}
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};
