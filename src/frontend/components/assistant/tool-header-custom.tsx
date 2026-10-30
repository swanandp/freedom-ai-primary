import { cn } from "@/frontend/lib/utils";
import { ToolHeaderProps } from "@frontend/components/ui/ai-elements/tool";
import { CollapsibleTrigger } from "../ui/collapsible";
import { ChevronDownIcon } from "lucide-react";
import { ToolUIPart, UITools, getToolName } from "ai";
import { getToolTitle as getToolTitleShared } from "@frontend/lib/assistant/tool-titles";

const getToolTitle = (toolPart: ToolUIPart<UITools>): string => {
  return getToolTitleShared(getToolName<UITools>(toolPart));
};

const indexBgColorMap: Record<ToolHeaderProps["state"], string> = {
  "input-streaming": "bg-gray-400", // irrelevant as we only render a loader state for input-streaming
  "input-available": "bg-primary-active",
  "output-available": "bg-green-800",
  "output-error": "bg-red-500",
};

export const ToolHeaderCustom = ({
  className,
  toolPart,
  index,
  ...props
}: Omit<ToolHeaderProps, "type" | "state"> & {
  toolPart: ToolUIPart<UITools>;
  index?: number;
}) => {
  const state = toolPart.state;
  const toolTitle = getToolTitle(toolPart);
  const formattedIndex = index ? String(index).padStart(2, "0") : null;
  const indexBgColor = indexBgColorMap[state] || "bg-primary-active";

  return (
    <CollapsibleTrigger
      className={cn(
        "group flex w-full items-center justify-between gap-4 p-3",
        className,
      )}
      {...props}
    >
      <div className="flex items-center gap-2 font-medium">
        {formattedIndex && (
          <span
            className={cn(
              "flex h-5 w-5 items-center justify-center rounded-xs text-[calc(var(--text-xs)-2px)] text-primary-on-button",
              indexBgColor,
            )}
          >
            {formattedIndex}
          </span>
        )}
        <span className="text-xs text-secondary">{toolTitle}</span>
      </div>
      <ChevronDownIcon className="size-4 text-primary transition-transform group-data-[state=open]:rotate-180" />
    </CollapsibleTrigger>
  );
};
