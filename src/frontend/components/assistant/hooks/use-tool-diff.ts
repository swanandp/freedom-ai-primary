import { useState, useEffect } from "react";
import { ToolUIPart, UITools, getToolName } from "ai";
import { Change } from "diff";
import {
  getDiffForParagraphOperation,
  getDiffForUpdateHeaderFooter,
  getDiffForAddToTable,
  getDiffForRemoveTableRow,
  getDiffForFormatParagraph,
} from "@frontend/lib/office/word/diff";
import { logException } from "@frontend/lib/sentry-utils";

interface UseToolDiffOptions {
  toolPart: ToolUIPart<UITools>;
  enabled: boolean;
}

interface UseToolDiffReturn {
  diffs: Change[];
  isLoadingDiff: boolean;
}

/**
 * Custom hook to calculate and manage diffs for tool invocations
 */
export const useToolDiff = ({
  toolPart,
  enabled,
}: UseToolDiffOptions): UseToolDiffReturn => {
  const [diffs, setDiffs] = useState<Change[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const fetchAndCalculateDiff = async () => {
      setIsLoading(true);
      try {
        const input = toolPart.input as Record<string, unknown>;
        const toolName = getToolName<UITools>(toolPart);

        let calculatedDiffs: Change[] = [];

        switch (toolName) {
          case "doParagraphOperation":
            calculatedDiffs = await getDiffForParagraphOperation(input);
            break;

          case "updateHeaderFooter":
            calculatedDiffs = await getDiffForUpdateHeaderFooter(input);
            break;

          case "addToTable":
            calculatedDiffs = await getDiffForAddToTable(input);
            break;

          case "removeTableRow":
            calculatedDiffs = await getDiffForRemoveTableRow(input);
            break;

          case "formatParagraph":
            calculatedDiffs = await getDiffForFormatParagraph(input);
            break;

          default:
            // For tools like addComment, acceptAllSuggestions, we don't show diff
            calculatedDiffs = [];
            break;
        }

        setDiffs(calculatedDiffs);
      } catch (error) {
        logException(error, "Error calculating diff", {
          component: "useToolDiff",
          action: "fetchAndCalculateDiff",
          extra: {
            toolName: getToolName<UITools>(toolPart),
          },
        });
        setDiffs([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAndCalculateDiff();
  }, [enabled, toolPart.input, toolPart]);

  return { diffs, isLoadingDiff: isLoading };
};
