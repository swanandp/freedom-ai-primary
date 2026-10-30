import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@radix-ui/react-collapsible";
import { ArrowRight, ArrowUp } from "lucide-react";
import { useState, useCallback, memo, useEffect } from "react";
import { Button } from "@frontend/components/ui/button";
import {
  useSuggestEdit,
  ToolCall,
} from "@frontend/hooks/playbook/useSuggestEdit";
import { useApplyEdits } from "@frontend/hooks/playbook/useApplyEdits";
import { toast } from "sonner";
import ToolInvocation from "@frontend/components/assistant/tool-invocation";
import { getToolName, ToolUIPart, UITools } from "ai";
import { ChangeMode } from "@frontend/lib/office/modes";
import { _executeTool } from "@frontend/hooks/utils/useToolExecution";
import { PositionSelector, type Position } from "./position-selector";
import { useSetAtom } from "jotai";
import { isExecutingToolsAtom } from "@frontend/atoms/execution";
import { updateActionTools } from "@/shared/tools/tools";

export interface ToolCallWithStatus extends ToolCall {
  status?: "pending" | "executing" | "completed" | "failed" | "dismissed";
  error?: string;
  timestamp?: string;
  updatedAt?: string;
}

interface PlaybookExecuteRuleSuggestionProps {
  matchedPosition?: string;
  playbookId: string;
  ruleId: string;
  executionId?: string;
  existingToolCalls?: ToolCallWithStatus[] | null;
}

interface ToolInvocationMemoProps {
  toolPart: ToolUIPart<UITools>;
  onModeSelection?: (toolPart: ToolUIPart<UITools>, mode: ChangeMode) => void;
  onDismiss?: (toolPart: ToolUIPart<UITools>) => void;
  index: number;
}

/**
 * Playbook execute rule suggestion component
 * @param status - The status of the rule
 * @returns
 */
const PlaybookExecuteRuleSuggestion = ({
  matchedPosition,
  playbookId,
  ruleId,
  executionId,
  existingToolCalls,
}: PlaybookExecuteRuleSuggestionProps) => {
  const [isSuggestionExpanded, setIsSuggestionExpanded] = useState(false);
  const [selectedPosition, setSelectedPosition] =
    useState<Position>("starting");
  const [suggestions, setSuggestions] = useState<ToolUIPart<UITools>[] | null>(
    null,
  );

  // Initialize suggestions from existing tool calls if available, used in execution details page navigated from history
  useEffect(() => {
    if (
      existingToolCalls &&
      Array.isArray(existingToolCalls) &&
      existingToolCalls.length > 0
    ) {
      const toolParts: ToolUIPart<UITools>[] = existingToolCalls.map(
        (toolCall: ToolCallWithStatus) => {
          // Determine state based on status
          let state: ToolUIPart<UITools>["state"] = "input-available";
          let output: unknown = undefined;
          let errorText: string | undefined = undefined;

          if (toolCall.status === "completed") {
            state = "output-available";
            output = { success: true };
          } else if (toolCall.status === "failed") {
            state = "output-error";
            errorText = toolCall.error || "Execution failed";
          } else if (toolCall.status === "dismissed") {
            // In history, show dismissed tools pending user action.
            // We can also possibly hide them from the suggestion list, if that's what product wants.
            state = "input-available";
          }

          return {
            type: `tool-${toolCall.toolName}` as any,
            toolCallId: toolCall.toolCallId,
            input: toolCall.input,
            state,
            output,
            errorText,
          } as ToolUIPart<UITools>;
        },
      );

      setSuggestions(toolParts);
    }
  }, [existingToolCalls]);

  const { mutate: suggestEdit, isPending } = useSuggestEdit();
  const { mutate: applyEdits } = useApplyEdits();
  const setIsExecutingTools = useSetAtom(isExecutingToolsAtom);

  // Update suggestion state and output after it's applied
  const updateSuggestionState = useCallback(
    (
      toolId: string,
      state: ToolUIPart<UITools>["state"],
      output?: unknown,
      errorText?: string,
    ) => {
      setSuggestions((prev) => {
        if (!prev) return prev;
        return prev.map((s) => {
          if (s.toolCallId !== toolId) return s;

          if (state === "output-error") {
            return {
              ...s,
              state,
              errorText: errorText || "An error occurred",
            } as ToolUIPart<UITools>;
          }

          return {
            ...s,
            state,
            output,
          } as ToolUIPart<UITools>;
        });
      });
    },
    [],
  );

  // remove suggestion after it's dismissed
  const removeSuggestionById = useCallback((toolId: string) => {
    setSuggestions((prev) => {
      if (!prev) return prev;
      const next = prev.filter((s) => s.toolCallId !== toolId);
      return next.length > 0 ? next : null;
    });
  }, []);

  /**
   * Execute & apply edits by a tool call suggestion
   */
  const handleToolExecution = useCallback(
    async (toolPart: ToolUIPart<UITools>, mode: ChangeMode) => {
      const toolId = toolPart.toolCallId;
      const toolName = getToolName<UITools>(toolPart);
      const isExecutableTool = toolName in updateActionTools;

      // Some tools (e.g. citeParagraph) do not require local execution
      if (!isExecutableTool) {
        if (executionId && playbookId && toolId) {
          applyEdits(
            {
              playbookId,
              executionId,
              edits: [
                {
                  ruleId,
                  toolId,
                  status: "completed",
                },
              ],
            },
            {
              onSuccess: () => {
                updateSuggestionState(toolId, "output-available", {
                  success: true,
                });
                toast.success("Changes applied successfully", {
                  position: "bottom-center",
                });
              },
              onError: (error) => {
                console.error("Failed to mark tool as completed:", error);
              },
            },
          );
        } else {
          toast.success(`${toolName} applied successfully`, {
            position: "bottom-center",
          });
          if (toolId) {
            updateSuggestionState(toolId, "output-available", {
              success: true,
            });
          }
        }
        return;
      }

      setIsExecutingTools(true);
      try {
        await _executeTool(
          toolPart,
          mode,
          undefined,
          (toolName, toolId, output) => {
            // Update suggestion state to output-available
            updateSuggestionState(toolId, "output-available", output);

            // Mark tool as completed if executionId is provided
            if (executionId && playbookId) {
              applyEdits(
                {
                  playbookId,
                  executionId,
                  edits: [
                    {
                      ruleId,
                      toolId,
                      status: "completed",
                    },
                  ],
                },
                {
                  onSuccess: () => {
                    toast.success(`Changes applied successfully`, {
                      position: "bottom-center",
                    });
                  },
                  onError: (error) => {
                    // Log but don't block the user - the tool was already applied
                    console.error("Failed to mark tool as completed:", error);
                  },
                },
              );
            } else {
              // If no executionId, just show success toast
              toast.success(`${toolName} applied successfully`, {
                position: "bottom-center",
              });
            }
          },
          (toolName, toolId, error) => {
            console.error("Tool execution failed:", error);
            toast.error(`Failed to execute ${toolName}`, {
              description: error.message,
              position: "bottom-center",
            });

            // Update suggestion state to output-error
            updateSuggestionState(
              toolId,
              "output-error",
              undefined,
              error.message,
            );

            // Mark tool as failed if executionId is provided
            if (executionId && playbookId) {
              applyEdits(
                {
                  playbookId,
                  executionId,
                  edits: [
                    {
                      ruleId,
                      toolId,
                      status: "failed",
                    },
                  ],
                },
                {
                  onError: (error) => {
                    console.error(
                      "Failed to apply edit mark tool as failed:",
                      error,
                    );
                  },
                },
              );
            }
          },
        );
      } finally {
        setIsExecutingTools(false);
      }
    },
    [
      applyEdits,
      executionId,
      playbookId,
      updateSuggestionState,
      ruleId,
      setIsExecutingTools,
    ],
  );

  /**
   * Dismiss a tool call suggestion
   */
  const handleDismiss = useCallback(
    (toolPart: ToolUIPart<UITools>) => {
      const toolId = toolPart.toolCallId;
      if (!toolId) return;

      if (executionId && playbookId) {
        applyEdits(
          {
            playbookId,
            executionId,
            edits: [
              {
                ruleId,
                toolId,
                status: "dismissed",
              },
            ],
          },
          {
            onSuccess: () => {
              // remove suggestion after it's dismissed
              if (toolId) {
                removeSuggestionById(toolId);
                toast.success("Suggestion dismissed", {
                  position: "bottom-center",
                });
              } else {
                toast.error("Failed to dismiss suggestion", {
                  description: "toolId is required to dismiss a suggestion",
                  position: "bottom-center",
                });
              }
            },
            onError: (error) => {
              console.error("Failed to mark suggestion as dismissed:", error);
              toast.error("Failed to dismiss suggestion", {
                description: error.message ?? undefined,
                position: "bottom-center",
              });
            },
          },
        );
      }
    },
    [applyEdits, executionId, playbookId, removeSuggestionById, ruleId],
  );

  /**
   * Suggest edits for a particular position
   */
  const handleSuggestEdit = () => {
    // reset existing suggestions if any
    setSuggestions(null);

    suggestEdit(
      {
        playbookId,
        ruleId,
        position: selectedPosition,
        executionId,
      },
      {
        onSuccess: (data) => {
          const rawSuggestions = data?.data?.suggestions || null;

          if (rawSuggestions && rawSuggestions?.length > 0) {
            // Convert ToolCall to ToolUIPart<UITools> with "input-available" state
            const toolParts: ToolUIPart<UITools>[] = rawSuggestions.map(
              (suggestion) =>
                ({
                  type: `tool-${suggestion.toolName}` as any,
                  toolCallId: suggestion.toolCallId,
                  input: suggestion.input,
                  state: "input-available" as const,
                }) as ToolUIPart<UITools>,
            );
            setSuggestions(toolParts);
          } else {
            toast.error("No suggestions available for this position.", {
              position: "bottom-center",
            });
          }
        },
        onError: (error) => {
          toast.error(
            error?.message ||
              "Failed to generate suggestions. Please try again.",
            {
              position: "bottom-center",
            },
          );
        },
      },
    );
  };

  return (
    <Collapsible
      open={isSuggestionExpanded}
      onOpenChange={setIsSuggestionExpanded}
      className="border-t-[0.5px] border-border-subtle"
    >
      <CollapsibleTrigger asChild>
        <div className="flex cursor-pointer items-center justify-between gap-2 p-4 select-none">
          <span className="text-xs text-primary">Suggestion</span>
          {isSuggestionExpanded ? (
            <ArrowUp size={12} className="text-secondary" />
          ) : (
            <ArrowRight size={12} className="text-secondary" />
          )}
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent className="px-4 pb-4">
        {/* Position Select */}
        <PositionSelector
          value={selectedPosition}
          onValueChange={setSelectedPosition}
          matchedPosition={matchedPosition}
          disabled={isPending}
        />

        {/* Suggest Edit Button */}
        <Button
          className="mt-2"
          onClick={handleSuggestEdit}
          disabled={isPending}
          loading={isPending}
        >
          <span className="text-2xs font-semibold text-primary-on-button">
            Suggest Edit
          </span>
        </Button>

        {/* Suggestions Display */}
        {suggestions && suggestions.length > 0 && (
          <div className="mt-3 space-y-2">
            {suggestions.map((toolPart, index) => (
              <ToolInvocationMemo
                key={toolPart.toolCallId}
                toolPart={toolPart}
                onModeSelection={handleToolExecution}
                onDismiss={handleDismiss}
                index={index + 1} // show 0th index as 1st index
              />
            ))}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
};

export { PlaybookExecuteRuleSuggestion };

/**
 * Memoized tool invocation wrapper to prevent re-renders
 */
const ToolInvocationMemo = memo(
  ({
    toolPart,
    onModeSelection,
    onDismiss,
    index,
  }: ToolInvocationMemoProps) => {
    return (
      <ToolInvocation
        toolPart={toolPart}
        onModeSelection={onModeSelection}
        onDismiss={onDismiss || (() => {})}
        index={index}
      />
    );
  },
);

ToolInvocationMemo.displayName = "ToolInvocationMemo";
