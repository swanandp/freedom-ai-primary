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

interface ToolActionsProps {
  hasParagraphId: boolean;
  onShow: () => void;
  onDismiss: () => void;
  onModeSelection: (mode: ChangeMode) => void;
  showConfirmation: boolean;
}

/**
 * A component that displays the tool actions.
 * @param param0 hasParagraphId: Whether the tool has a paragraph ID
 * @param param1 onShow: The function to scroll to the place where the tool was invoked
 * @param param1 onDismiss: The function to dismiss the tool invocation
 * @param param1 onModeSelection: The function to select the mode
 * @returns The tool actions component
 */
export const ToolActions = ({
  hasParagraphId,
  onShow,
  onDismiss,
  onModeSelection,
  showConfirmation,
}: ToolActionsProps) => {
  return (
    <div className="flex flex-row flex-wrap items-center justify-between gap-2">
      {/* Show button */}
      {hasParagraphId ? (
        <Button size="sm" variant="outline" onClick={onShow}>
          <span className="text-xs">Show</span>
        </Button>
      ) : null}

      {showConfirmation && (
        <div className="flex flex-row flex-wrap items-center gap-2">
          {/* Dismiss button */}
          <Button size="sm" variant="outline" onClick={onDismiss}>
            <span className="text-xs">Dismiss</span>
          </Button>

          {/* Apply changes dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm">
                <span className="text-xs">Apply Changes</span>{" "}
                <ChevronDownIcon className="size-2" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem
                onClick={() => onModeSelection(ChangeMode.TRACK_CHANGES)}
              >
                Apply as tracked change
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onModeSelection(ChangeMode.NO_TRACKING)}
              >
                Apply
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  onModeSelection(ChangeMode.NO_TRACKING_AND_COMMENT)
                }
              >
                Apply with comment
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onModeSelection(ChangeMode.TRACK_AND_COMMENT)}
              >
                Apply as tracked change with comment
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
};
