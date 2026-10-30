import { Change } from "diff";
import { Skeleton } from "@frontend/components/ui/skeleton";
import { Button } from "@frontend/components/ui/button";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState, useMemo, useCallback, memo } from "react";
import { cn } from "@/frontend/lib/utils";

interface DiffDisplayProps {
  diffs: Change[];
  isLoading?: boolean;
  compact?: boolean;
}

/**
 * Strip HTML tags from a string while preserving spaces and newlines
 */
const stripHtmlTags = (html: string): string => {
  // Use a temporary div to parse HTML and extract text
  const tmp = document.createElement("DIV");
  tmp.innerHTML = html;

  // Get text content which preserves newlines
  let text = tmp.textContent || tmp.innerText || "";

  // Replace common HTML entities that represent spaces
  text = text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  return text;
};

/**
 * Collapses text to a single line, replacing newlines with spaces
 * @param text The text to collapse
 * @returns Single-line text with spaces and dashes preserved
 */
const collapseToSingleLine = (text: string): string => {
  return text.replace(/\n+/g, " ").trim();
};

/**
 * Truncates diffs to show only changed parts with minimal context, ensuring single-line output
 * Shows "..." at start only if change is not at beginning, and at end only if change is not at end
 * @param diffs The diffs to truncate
 * @returns Truncated diffs with ellipsis for collapsed sections
 */
const truncateDiffs = (diffs: Change[]): Change[] => {
  if (diffs.length === 0) return [];

  const maxUnchangedLength = 25;
  const maxChangeLength = 80;
  const result: Change[] = [];

  // Find first and last change indices
  let firstChangeIndex = -1;
  let lastChangeIndex = -1;
  for (let i = 0; i < diffs.length; i++) {
    if (diffs[i].added || diffs[i].removed) {
      if (firstChangeIndex === -1) firstChangeIndex = i;
      lastChangeIndex = i;
    }
  }

  // If no changes, return empty
  if (firstChangeIndex === -1) {
    return [];
  }

  // Process each diff part
  for (let i = 0; i < diffs.length; i++) {
    const part = diffs[i];

    if (part.added || part.removed) {
      // Collapse and truncate change
      let value = collapseToSingleLine(part.value);
      if (value.length > maxChangeLength) {
        value = value.substring(0, maxChangeLength) + "...";
      }
      result.push({ ...part, value });
    } else {
      // Unchanged part - only show context around first/last change
      const isBeforeFirstChange = i < firstChangeIndex;
      const isAfterLastChange = i > lastChangeIndex;

      if (isBeforeFirstChange && i === firstChangeIndex - 1) {
        // Show context before first change
        const contextLength = Math.min(maxUnchangedLength, 15);
        if (part.value.length > contextLength) {
          result.push({
            ...part,
            value:
              "..." + part.value.substring(part.value.length - contextLength),
          });
        } else {
          result.push(part);
        }
      } else if (isAfterLastChange && i === lastChangeIndex + 1) {
        // Show context after last change
        const contextLength = Math.min(maxUnchangedLength, 15);
        if (part.value.length > contextLength) {
          result.push({
            ...part,
            value: part.value.substring(0, contextLength) + "...",
          });
        } else {
          result.push(part);
        }
      }
      // Skip unchanged parts between changes
    }
  }

  return result;
};

/**
 * A component that displays the diffs in a readable format.
 * @param diffs The diffs to display
 * @param isLoading Whether the diffs are loading
 * @param compact Whether to use compact styling with truncation and toggle (default: false)
 * @returns The diff display component
 */
const DiffDisplayComponent = ({
  diffs,
  isLoading = false,
  compact = false,
}: DiffDisplayProps) => {
  // When compact is true, start truncated and show toggle
  const [isTruncated, setIsTruncated] = useState(compact);

  // Memoize expensive truncation calculation
  const displayDiffs = useMemo(
    () => (isTruncated ? truncateDiffs(diffs) : diffs),
    [diffs, isTruncated],
  );

  const containerClassName = cn(
    compact
      ? "my-1 rounded border-[0.5px] border-border-subtle bg-block-bg px-2 py-1"
      : "mx-2 my-6 rounded-sm border-[0.5px] border-border-subtle bg-block-bg px-3 py-1.5",
  );

  const handleToggle = useCallback(() => {
    setIsTruncated((prev) => !prev);
  }, []);

  if (isLoading) {
    return (
      <div className={containerClassName}>
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
        </div>
      </div>
    );
  }

  if (diffs.length === 0) return null;

  return (
    <div className={containerClassName}>
      <div className="text-xs">
        {compact && (
          <div className="mb-1 flex items-center justify-end">
            <Button
              variant="ghost"
              size="sm"
              className="h-5 px-1.5 text-xs text-tertiary hover:text-primary"
              onClick={handleToggle}
            >
              {isTruncated ? (
                <>
                  Show full
                  <ChevronDown className="ml-1 size-3" />
                </>
              ) : (
                <>
                  Show less
                  <ChevronUp className="ml-1 size-3" />
                </>
              )}
            </Button>
          </div>
        )}
        <div className="wrap-break-word whitespace-pre-wrap">
          {displayDiffs.map((part, index) => {
            // Added text
            if (part.added) {
              return (
                <span key={index} className="text-green-600">
                  &nbsp;{stripHtmlTags(part.value)}
                </span>
              );
            }

            // Removed text
            if (part.removed) {
              return (
                <span key={index} className="text-red-600">
                  {part.value}
                </span>
              );
            }

            // Unchanged text
            return <span key={index}>{part.value}</span>;
          })}
        </div>
      </div>
    </div>
  );
};

DiffDisplayComponent.displayName = "DiffDisplay";

// Memoize the component to prevent unnecessary re-renders
const MemoizedDiffDisplay = memo(DiffDisplayComponent);
MemoizedDiffDisplay.displayName = "DiffDisplay";

export const DiffDisplay = MemoizedDiffDisplay;
