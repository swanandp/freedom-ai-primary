import { Button } from "@/frontend/components/ui/button";
import { TextShimmer } from "@frontend/components/ui/text-shimmer";
import { Lightbulb, ChevronDownIcon } from "lucide-react";
import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@frontend/components/ui/dropdown-menu";
import { ChangeMode } from "@frontend/lib/office/modes";
import {
  useSuggestAllEdits,
  useSuggestAllEditsStatus,
  useApplyEdits,
} from "@frontend/hooks/playbook";
import { toast } from "sonner";
import { batchExecuteTool } from "@frontend/hooks/utils/useToolExecution";
import { ToolUIPart, UITools } from "ai";
import { useQueryClient } from "@tanstack/react-query";
import { isExecutingToolsAtom } from "@frontend/atoms/execution";
import { useSetAtom } from "jotai";
import { updateActionTools } from "@/shared/tools/tools";

interface PlaybookExecuteFooterProps {
  playbookId: string;
  executionId: string;
  disabled?: boolean;
}

/**
 * Footer component for playbook execution page with fixed positioning
 * Contains action buttons for playbook execution results
 */
const PlaybookExecuteFooter = ({
  playbookId,
  executionId,
  disabled = false,
}: PlaybookExecuteFooterProps) => {
  const [isApplying, setIsApplying] = useState(false);
  const [isSuggestionInitiated, setIsSuggestionInitiated] = useState(false);
  const queryClient = useQueryClient();

  // Hooks for suggesting and applying edits
  const suggestAllEdits = useSuggestAllEdits();
  const applyEdits = useApplyEdits();
  const setIsExecutingTools = useSetAtom(isExecutingToolsAtom);

  // Poll for status when suggestion is triggered, or always enabled to check for existing suggestions
  const {
    data: suggestAllEditsStatusData,
    isFetching: isSuggestAllEditsStatusFetching,
    isLoading: isSuggestAllEditsStatusLoading,
    error: suggestAllEditsStatusError,
  } = useSuggestAllEditsStatus({
    playbookId,
    executionId,
    enabled: !!playbookId && !!executionId,
  });

  // Clear cached status query so fresh polling starts from scratch
  const clearSuggestAllEditsStatus = useCallback(() => {
    if (!playbookId || !executionId) {
      return;
    }

    queryClient.removeQueries({
      queryKey: ["suggest-all-edits-status", playbookId, executionId],
    });
  }, [executionId, playbookId, queryClient]);

  // Read suggestion progress details from status response, or fall back to zeroed state
  const suggestionStatus = suggestAllEditsStatusData?.data;
  const overallStatus = suggestionStatus?.status;
  const suggestionRules = suggestionStatus?.rules ?? [];
  const totalCount = isSuggestionInitiated
    ? (suggestionStatus?.totalRules ?? 0)
    : 0;
  const currentCount = isSuggestionInitiated
    ? (suggestionStatus?.completedRules ?? 0)
    : 0;
  const hasSuggestions = suggestionRules.some(
    (rule) => Array.isArray(rule.toolCalls) && rule.toolCalls.length > 0,
  );

  // Check if all tool calls are already applied (status === "completed")
  const allToolCallsApplied = useMemo(() => {
    if (!hasSuggestions) return false;

    // Get all tool calls from all rules
    const allToolCalls = suggestionRules.flatMap(
      (rule) => (rule.toolCalls || []) as any[],
    );

    // If no tool calls, return false
    if (allToolCalls.length === 0) return false;

    // Check if all tool calls have status "completed"
    return allToolCalls.every((toolCall) => toolCall?.status === "completed");
  }, [suggestionRules, hasSuggestions]);

  const isStatusPending =
    isSuggestionInitiated &&
    (isSuggestAllEditsStatusLoading ||
      isSuggestAllEditsStatusFetching ||
      overallStatus === undefined ||
      overallStatus === "not_started" ||
      overallStatus === "in_progress");
  const isLoading =
    isSuggestionInitiated && (suggestAllEdits.isPending || isStatusPending);
  // Show apply controls if:
  // 1. Suggestions exist (either from current session or previous session)
  // 2. We're not currently loading new suggestions
  // 3. Status is either completed or undefined (undefined means suggestions exist but status hasn't been fetched yet)
  // 4. Not all tool calls are already applied
  const showApplyChanges =
    hasSuggestions &&
    !isLoading &&
    !allToolCallsApplied &&
    (overallStatus === "completed" || overallStatus === undefined);
  const progressPercentage =
    totalCount > 0 ? Math.min(100, (currentCount / totalCount) * 100) : 0;

  // Handle suggestion errors
  useEffect(() => {
    if (suggestAllEdits.isError) {
      toast.error("Error suggesting edits", {
        description:
          suggestAllEdits.error?.message ||
          "Failed to generate edit suggestions",
        position: "bottom-center",
      });
      setIsSuggestionInitiated(false);
      clearSuggestAllEditsStatus();
    }
  }, [
    clearSuggestAllEditsStatus,
    suggestAllEdits.error,
    suggestAllEdits.isError,
  ]);

  useEffect(() => {
    if (!suggestAllEditsStatusError) {
      return;
    }

    const message =
      suggestAllEditsStatusError instanceof Error
        ? suggestAllEditsStatusError.message
        : "Unknown error occurred";

    toast.error("Unable to fetch suggestion status", {
      description: message,
      position: "bottom-center",
    });
    setIsSuggestionInitiated(false);
    clearSuggestAllEditsStatus();
  }, [clearSuggestAllEditsStatus, suggestAllEditsStatusError]);

  // Kick off a fresh suggestion run and begin polling for its status
  const handleSuggestAllEdits = () => {
    if (!playbookId || !executionId) {
      toast.error("Unable to suggest edits", {
        description: "Playbook execution is still running. Please try again.",
        position: "bottom-center",
      });
      return;
    }

    if (isLoading || (isSuggestionInitiated && overallStatus !== "completed")) {
      return;
    }

    clearSuggestAllEditsStatus();
    suggestAllEdits.reset();
    setIsSuggestionInitiated(true);

    // Trigger the mutation
    suggestAllEdits.mutate({ playbookId, executionId });
  };

  // Invalidate execution status when suggestions complete to ensure tool calls appear immediately
  useEffect(() => {
    if (
      isSuggestionInitiated &&
      overallStatus === "completed" &&
      playbookId &&
      executionId
    ) {
      // Invalidate execution status so the page refetches and shows the new tool calls
      queryClient.invalidateQueries({
        queryKey: ["playbook-execution-status", playbookId, executionId],
      });
    }
  }, [
    isSuggestionInitiated,
    overallStatus,
    playbookId,
    executionId,
    queryClient,
  ]);

  // Apply every suggested edit locally, then persist completion state to backend
  const handleModeSelection = async (mode: ChangeMode) => {
    const rules = suggestionRules;

    // Build toolParts array from all tool calls across all rules
    const toolParts: Array<ToolUIPart<UITools> & { ruleId: string }> = [];

    rules.forEach((rule) => {
      (rule.toolCalls || []).forEach((toolCall: any) => {
        toolParts.push({
          type: `tool-${toolCall.toolName}` as any,
          toolCallId: toolCall.toolCallId,
          input: toolCall.input,
          state: "input-available" as const,
          ruleId: rule.ruleId, // Attach ruleId for later reference
        });
      });
    });

    if (toolParts.length === 0) {
      toast.error("No edits to apply", {
        description: "No suggested edits were found to apply",
        position: "bottom-center",
      });
      return;
    }

    const executableToolParts = toolParts.filter((part) => {
      const toolName = part.type.startsWith("tool-")
        ? part.type.slice(5)
        : part.type;
      return toolName in updateActionTools;
    });
    const hasExecutableTools = executableToolParts.length > 0;

    setIsApplying(true);
    if (hasExecutableTools) {
      setIsExecutingTools(true);
    }

    try {
      // Execute all tools locally in Word with the selected mode
      if (hasExecutableTools) {
        await batchExecuteTool(
          executableToolParts,
          mode,
          undefined,
          (toolName, toolId) => {
            console.log(`Tool ${toolName} (${toolId}) executed successfully`);
          },
          (toolName, toolId, error) => {
            console.error(`Tool ${toolName} (${toolId}) failed:`, error);
          },
        );
      }

      // After successful execution, mark all tools as completed in the backend
      const edits = toolParts.map((toolPart) => ({
        ruleId: toolPart.ruleId,
        toolId: toolPart.toolCallId,
        status: "completed",
      }));

      applyEdits.mutate(
        { playbookId, executionId, edits },
        {
          onSuccess: () => {
            toast.success("All edits applied successfully", {
              description: `${edits.length} ${edits.length === 1 ? "edit" : "edits"} applied to document`,
              position: "bottom-center",
            });
            // Reset state to allow suggesting again
            setIsSuggestionInitiated(false);
            suggestAllEdits.reset();
            clearSuggestAllEditsStatus();
          },
          onError: (error) => {
            console.error("Failed to mark edits as completed:", error);
            toast.error("Edits applied but failed to update status", {
              description: "The changes were applied to your document",
              position: "bottom-center",
            });
          },
        },
      );
    } catch (error) {
      console.error("Failed to apply edits:", error);
      toast.error("Failed to apply edits", {
        description:
          error instanceof Error ? error.message : "Unknown error occurred",
        position: "bottom-center",
      });
    } finally {
      if (hasExecutableTools) {
        setIsExecutingTools(false);
      }
      setIsApplying(false);
    }
  };

  // Render footer controls along with progress indicator while suggestions load
  return (
    <div className="fixed right-0 bottom-0 left-0 z-10 border-t-[0.5px] border-border-subtle bg-background">
      <div className="flex items-center justify-between px-4 py-3">
        {isLoading ? (
          <div className="flex flex-col gap-0.5">
            <TextShimmer className="text-xs text-muted-foreground">
              Loading suggestions
            </TextShimmer>
            <div className="text-sm font-medium">
              {currentCount} of {totalCount}
            </div>
          </div>
        ) : (
          <div />
        )}

        {showApplyChanges ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" disabled={isApplying}>
                <span className="text-xs">
                  {isApplying ? "Applying..." : "Apply all changes"}
                </span>{" "}
                <ChevronDownIcon className="size-2" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem
                onClick={() => handleModeSelection(ChangeMode.TRACK_CHANGES)}
                disabled={isApplying}
              >
                Apply as tracked change
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => handleModeSelection(ChangeMode.NO_TRACKING)}
                disabled={isApplying}
              >
                Apply
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  handleModeSelection(ChangeMode.NO_TRACKING_AND_COMMENT)
                }
                disabled={isApplying}
              >
                Apply with comment
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  handleModeSelection(ChangeMode.TRACK_AND_COMMENT)
                }
                disabled={isApplying}
              >
                Apply as tracked change with comment
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button
            onClick={handleSuggestAllEdits}
            disabled={disabled || isLoading || allToolCallsApplied}
            loading={isLoading}
            className="bg-elevated-subtle text-2xs text-primary"
          >
            <Lightbulb size={16} />
            Suggest all edits
          </Button>
        )}
      </div>

      {/* Show progress bar to visualize suggestion completion */}
      {isLoading && (
        <div className="h-1 w-full bg-muted">
          <motion.div
            className="h-full bg-primary"
            initial={{ width: 0 }}
            animate={{ width: `${progressPercentage}%` }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
          />
        </div>
      )}
    </div>
  );
};

export { PlaybookExecuteFooter };
