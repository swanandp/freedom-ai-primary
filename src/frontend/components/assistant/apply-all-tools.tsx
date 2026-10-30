import { useMemo, memo } from "react";
import { ToolUIPart, UITools } from "ai";
import { Button } from "@frontend/components/ui/button";
import { ChangeMode } from "@frontend/lib/office/modes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@frontend/components/ui/dropdown-menu";
import { ChevronDownIcon } from "lucide-react";
import { updateActionTools } from "@/shared/tools/tools";
import { batchExecuteTool } from "@/frontend/hooks/utils/useToolExecution";
import { isExecutingToolsAtom } from "@frontend/atoms/execution";
import { useSetAtom } from "jotai";

interface ApplyAllToolsProps {
  messageId: string;
  parts: ToolUIPart<UITools>[];
  onDismiss: (toolParts: ToolUIPart<UITools>[]) => void;
  addToolResult: (result: {
    toolCallId: string;
    output: unknown;
    tool: string;
  }) => void;
  saveMessages?: () => Promise<void>;
  isLastAssistantMessage?: (messageId: string) => boolean;
}

const ApplyAllToolsComponent = ({
  messageId,
  parts,
  onDismiss,
  addToolResult,
  saveMessages,
  isLastAssistantMessage,
}: ApplyAllToolsProps) => {
  const setIsExecutingTools = useSetAtom(isExecutingToolsAtom);
  const documentActionParts = useMemo(() => {
    return parts.filter(
      (part) =>
        Object.keys(updateActionTools).includes(
          part.type.replace("tool-", ""),
        ) && part.state !== "output-available",
    );
  }, [parts]);

  const handleModeSelection = async (mode: ChangeMode) => {
    setIsExecutingTools(true);
    await batchExecuteTool(
      parts,
      mode,
      undefined,
      (toolName: string, toolId: string, output: unknown) => {
        console.log("Adding tool result...");
        // Add tool result on success
        addToolResult({
          toolCallId: toolId,
          output,
          tool: toolName,
        });
      },
    );

    if (
      typeof isLastAssistantMessage === "function" &&
      !isLastAssistantMessage(messageId)
    ) {
      await saveMessages?.();
    }

    setIsExecutingTools(false);
  };

  if (
    documentActionParts.length <= 1 ||
    documentActionParts.every(
      (part) =>
        part.state === "output-available" || part.state === "output-error",
    )
  ) {
    return null;
  }

  const handleDismissAll = () => {
    onDismiss(parts);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs leading-[1.6]">
        Do you want to add the suggestions above ?
      </p>
      <div className="flex flex-row items-center justify-between">
        <Button variant="outline" size="sm" onClick={handleDismissAll}>
          Dismiss all
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm">
              <span className="text-xs">Apply all changes</span>{" "}
              <ChevronDownIcon className="size-2" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem
              onClick={() => handleModeSelection(ChangeMode.TRACK_CHANGES)}
            >
              Apply as tracked change
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => handleModeSelection(ChangeMode.NO_TRACKING)}
            >
              Apply
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                handleModeSelection(ChangeMode.NO_TRACKING_AND_COMMENT)
              }
            >
              Apply with comment
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleModeSelection(ChangeMode.TRACK_AND_COMMENT)}
            >
              Apply as tracked change with comment
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};

// Memoize the component to prevent re-renders when parent re-renders
// Only re-render when parts array changes (items added/removed or state changes)
const ApplyAllTools = memo(ApplyAllToolsComponent, (prevProps, nextProps) => {
  // Custom comparison: only re-render if parts length or states changed
  if (prevProps.parts.length !== nextProps.parts.length) {
    return false; // Props changed, re-render
  }

  // Check if any part states have changed
  for (let i = 0; i < prevProps.parts.length; i++) {
    if (prevProps.parts[i].state !== nextProps.parts[i].state) {
      return false; // Props changed, re-render
    }
  }

  // Props are equal, skip re-render
  return true;
});

ApplyAllTools.displayName = "ApplyAllTools";

export default ApplyAllTools;
