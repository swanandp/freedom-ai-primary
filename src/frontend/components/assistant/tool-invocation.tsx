import { ToolUIPart, UITools } from "ai";
import {
  Tool,
  ToolContent,
  ToolInput,
} from "@frontend/components/ui/ai-elements/tool";
import { ChangeMode } from "@frontend/lib/office/modes";
import { scrollToToolParagraph } from "@frontend/lib/office/word/scroll";
import { useMemo, memo } from "react";
import { DiffDisplay } from "./diff-display";
import { ToolActions } from "./tool-actions";
import { useToolDiff } from "@frontend/components/assistant/hooks/use-tool-diff";
import { ToolHeaderCustom } from "./tool-header-custom";
import { cn } from "@/frontend/lib/utils";

interface ToolInvocationProps {
  toolPart: ToolUIPart<UITools>;
  onModeSelection?: (toolCaall: ToolUIPart<UITools>, mode: ChangeMode) => void;
  index?: number;
  onDismiss: (toolPart: ToolUIPart<UITools>) => void;
}

const toolBgColorMap: Record<ToolUIPart["state"], string> = {
  "input-streaming": "bg-back-bg",
  "input-available": "bg-back-bg",
  "output-available": "bg-green-50",
  "output-error": "bg-red-50",
};

const toolBorderColorMap: Record<ToolUIPart["state"], string> = {
  "input-streaming": "border-border-subtle",
  "input-available": "border-border-subtle",
  "output-available": "border-green-100",
  "output-error": "border-red-100",
};

const ToolInvocationComponent = ({
  toolPart,
  onModeSelection,
  index,
  onDismiss,
}: ToolInvocationProps) => {
  // Show human-in-the-loop confirmation UI when tool is ready for input
  const showConfirmation =
    toolPart.state === "input-available" ||
    toolPart.state === "input-streaming";

  // Check if the tool input has a paragraph ID for the Show button
  const hasParagraphId = useMemo(() => {
    const input = toolPart.input as Record<string, unknown>;
    const paragraphId = input?.paragraphId;
    return Boolean(paragraphId && typeof paragraphId === "string");
  }, [toolPart.input]);

  // Calculate diff for tool invocation
  const { diffs, isLoadingDiff } = useToolDiff({
    toolPart,
    enabled: showConfirmation,
  });

  const handleModeSelection = async (mode: ChangeMode) => {
    if (onModeSelection && toolPart.toolCallId) {
      await scrollToToolParagraph(
        toolPart.input,
        "ToolInvocation",
        "handleModeSelection",
      );
      onModeSelection(toolPart, mode);
    }
  };

  const handleDismiss = () => {
    onDismiss(toolPart);
  };

  const handleShow = async () => {
    await scrollToToolParagraph(toolPart.input, "ToolInvocation", "handleShow");
  };

  const dismissed = useMemo(() => {
    // Check if 'dismissed' exists and is true on toolPart.output, otherwise false
    return typeof toolPart?.output === "object" &&
      "dismissed" in toolPart.output
      ? !!(toolPart.output as { dismissed?: boolean }).dismissed
      : false;
  }, [toolPart.output]);

  if (dismissed || toolPart.type === "tool-citeParagraph") {
    return null;
  }

  return (
    <Tool
      className={cn(
        "border-[0.5px]",
        toolBgColorMap[toolPart.state],
        toolBorderColorMap[toolPart.state],
      )}
      defaultOpen={index === 1}
    >
      <ToolHeaderCustom toolPart={toolPart} index={index} />
      <ToolContent>
        {/* tool input result & parameters are only shown in dev mode */}
        {import.meta.env.DEV && <ToolInput input={toolPart.input} />}

        <DiffDisplay diffs={diffs} isLoading={isLoadingDiff} />
        <div className="px-2 pb-2">
          <ToolActions
            hasParagraphId={hasParagraphId}
            onShow={handleShow}
            onDismiss={handleDismiss}
            onModeSelection={handleModeSelection}
            showConfirmation={showConfirmation}
          />
        </div>
      </ToolContent>
    </Tool>
  );
};

// Memoize to prevent re-renders when other tools update
// Only re-render when this specific tool's state changes
const ToolInvocation = memo(ToolInvocationComponent, (prevProps, nextProps) => {
  // Re-render if the tool state changed
  if (prevProps.toolPart.state !== nextProps.toolPart.state) {
    return false;
  }

  // Re-render if the output changed (for dismissed state or error messages)
  if (prevProps.toolPart.output !== nextProps.toolPart.output) {
    return false;
  }

  // Props are equal, skip re-render
  return true;
});

ToolInvocation.displayName = "ToolInvocation";

export default ToolInvocation;
