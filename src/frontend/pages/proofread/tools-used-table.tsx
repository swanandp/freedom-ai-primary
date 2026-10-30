import { Button } from "@frontend/components/ui/button";
import { Checkbox } from "@frontend/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@frontend/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@frontend/components/ui/table";
import {
  Check,
  MoreVertical,
  Eye,
  ArrowUpRight,
  ChevronDownIcon,
} from "lucide-react";
import { scrollToParagraph } from "@frontend/lib/office/word/scroll";
import { ChangeMode } from "@frontend/lib/office/modes";
import { _executeTool } from "@frontend/hooks/utils/useToolExecution";
import { getToolName, ToolUIPart, UITools } from "ai";
import { toast } from "sonner";
import { useState, useEffect, useMemo } from "react";
import { ListReorderPreview } from "./list-reorder-preview";
import { run } from "@frontend/lib/office/helper";
import { getParagraphByUniqueLocalId } from "@frontend/lib/office/word/paragraph";
import { getToolTitle } from "@/frontend/lib/assistant/tool-titles";
import { DiffDisplay } from "@frontend/components/assistant/diff-display";
import { useToolDiff } from "@frontend/components/assistant/hooks/use-tool-diff";
import { TablePagination } from "./table-pagination";

interface ToolsUsedTableProps {
  tools: any[];
  ruleId: string;
  ruleSlug?: string;
  executedTools: Set<string>;
  onToolExecuted: (toolId: string) => void;
}

const showReorderListPreview = (tool: any) => {
  return (
    tool &&
    tool.toolName === "reorderList" &&
    tool.input?.originalList &&
    tool.input?.changeDiff
  );
};

/**
 * Determines if a tool should show diff display
 * @param toolName The name of the tool
 * @returns Whether the tool modifies the document and should show diff
 */
const shouldShowDiff = (toolName: string): boolean => {
  const diffEnabledTools = [
    "doParagraphOperation",
    "updateHeaderFooter",
    "addToTable",
    "removeTableRow",
    "formatParagraph",
  ];
  return diffEnabledTools.includes(toolName);
};

/**
 * Component that renders the content of a tool cell, including diff display
 */
const ToolCellContent = ({
  tool,
  toolPart,
}: {
  tool: any;
  toolPart: ToolUIPart<UITools>;
}) => {
  const showDiff = shouldShowDiff(tool.toolName);
  const { diffs, isLoadingDiff } = useToolDiff({
    toolPart,
    enabled: showDiff,
  });

  return (
    <div>
      {/* Comment/Content text */}
      <div className="text-xs text-primary">
        {tool.input?.comment || tool.input?.content || tool.input?.context}
      </div>

      {/* Diff display */}
      {showDiff && (
        <DiffDisplay diffs={diffs} isLoading={isLoadingDiff} compact />
      )}

      {/* Tool title */}
      <div className="mt-1 text-2xs text-tertiary">
        {getToolTitle(tool.toolName)}
      </div>
    </div>
  );
};

const ITEMS_PER_PAGE = 3;

export const ToolsUsedTable = ({
  tools,
  ruleId,
  ruleSlug,
  executedTools,
  onToolExecuted,
}: ToolsUsedTableProps) => {
  const [selectedTools, setSelectedTools] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [viewToolId, setViewToolId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Reset to page 1 when tools array changes
  useEffect(() => {
    setCurrentPage(1);
  }, [tools.length]);

  // Calculate pagination values
  const totalPages = Math.ceil(tools.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, tools.length);
  const paginatedTools = useMemo(
    () => tools.slice(startIndex, endIndex),
    [tools, startIndex, endIndex],
  );

  // Handle page change
  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  // Helper function to scroll to and select a paragraph
  const scrollAndSelectParagraph = async (paragraphId: string) => {
    try {
      // First scroll to the paragraph
      await scrollToParagraph(paragraphId);

      // Then select the paragraph
      await run(async (context) => {
        const paragraph = await getParagraphByUniqueLocalId(
          context,
          paragraphId,
        ).unwrapOr(null);

        if (!paragraph) {
          throw new Error(`Paragraph with ID ${paragraphId} not found`);
        }

        // Get the range of the paragraph and select it
        const range = paragraph.getRange("Whole");
        range.select();

        await context.sync();
      });
    } catch (error) {
      console.error("Failed to scroll and select paragraph:", error);
      throw error;
    }
  };

  // Tool execution logic using the shared tool execution function
  const handleModeSelection = async (
    mode: ChangeMode,
    tool: any,
    ruleId: string,
  ) => {
    const toolId = `${ruleId}-${tool.toolCallId}`;

    if (executedTools.has(toolId)) {
      toast.error("This tool has already been executed");
      return;
    }
    console.log("Debug - tool:", ruleSlug);
    try {
      const toolPart: ToolUIPart<UITools> = {
        type: tool.type,
        toolCallId: tool.toolCallId,
        input: tool.input,
        state: "input-available" as const,
      };

      await _executeTool(toolPart, mode);
      onToolExecuted(toolId);
      toast.success(
        `Tool executed successfully: ${getToolTitle(getToolName<UITools>(toolPart))}`,
      );
    } catch (error) {
      console.error(`Error executing tool ${tool.type}:`, error);
      toast.error(
        `Error executing ${tool.type}: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  };

  // Handle individual tool selection
  const handleToolSelection = (toolId: string, checked: boolean) => {
    const newSelectedTools = new Set(selectedTools);
    if (checked) {
      newSelectedTools.add(toolId);
    } else {
      newSelectedTools.delete(toolId);
    }
    setSelectedTools(newSelectedTools);
  };

  // Handle select all - only selects visible items on current page
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const visibleToolIds = paginatedTools.map(
        (_, index) => `tool-${startIndex + index}`,
      );
      const newSelectedTools = new Set(selectedTools);
      visibleToolIds.forEach((id) => newSelectedTools.add(id));
      setSelectedTools(newSelectedTools);
      // Update selectAll state based on whether all visible items are selected
      setSelectAll(
        visibleToolIds.every((id) => newSelectedTools.has(id)) &&
          visibleToolIds.length > 0,
      );
    } else {
      // Deselect only visible items
      const visibleToolIds = paginatedTools.map(
        (_, index) => `tool-${startIndex + index}`,
      );
      const newSelectedTools = new Set(selectedTools);
      visibleToolIds.forEach((id) => newSelectedTools.delete(id));
      setSelectedTools(newSelectedTools);
      setSelectAll(false);
    }
  };

  // Update selectAll state when paginated tools or selectedTools change
  useEffect(() => {
    const visibleToolIds = paginatedTools.map(
      (_, index) => `tool-${startIndex + index}`,
    );
    const allVisibleSelected =
      visibleToolIds.length > 0 &&
      visibleToolIds.every((id) => selectedTools.has(id));
    setSelectAll(allVisibleSelected);
  }, [paginatedTools, selectedTools, startIndex]);

  // Apply selected tools
  const handleApplySelected = async (mode: ChangeMode) => {
    const selectedToolObjects = tools.filter((_, index) =>
      selectedTools.has(`tool-${index}`),
    );

    for (const tool of selectedToolObjects) {
      try {
        const toolPart: ToolUIPart<UITools> = {
          type: `tool-${tool.toolName}` as any,
          toolCallId: tool.toolCallId,
          input: tool.input,
          state: "input-available" as const,
        };

        await _executeTool(toolPart, mode);
        const toolId = `${ruleId}-${tool.toolCallId}`;
        onToolExecuted(toolId);
      } catch (error) {
        console.error(`Error executing tool ${tool.toolName}:`, error);
        toast.error(
          `Error executing ${tool.toolName}: ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    }

    // FIXME: Success toast is coming up in case of error too
    if (selectedToolObjects.length > 0) {
      toast.success(`Applied ${selectedToolObjects.length} tools successfully`);
      setSelectedTools(new Set());
      setSelectAll(false);
    }
  };

  if (!tools || tools.length === 0) {
    return null;
  }

  // Show preview if a tool view is selected
  if (viewToolId) {
    const toolIndex = parseInt(viewToolId.replace("tool-", ""));
    const tool = tools[toolIndex];

    if (showReorderListPreview(tool)) {
      return (
        <ListReorderPreview
          originalList={tool.input.originalList}
          changeDiff={tool.input.changeDiff}
          onBack={() => setViewToolId(null)}
        />
      );
    }
  }

  return (
    <div>
      <Table className="table-fixed">
        <TableHeader>
          <TableRow className="bg-back-bg2">
            <TableHead className="w-12">
              <div className="flex items-center justify-center">
                <Checkbox
                  checked={selectAll}
                  onCheckedChange={handleSelectAll}
                  className="size-3.5 data-[state=checked]:border-transparent data-[state=checked]:bg-primary-active"
                />
              </div>
            </TableHead>
            <TableHead className="font-semiboldwhitespace-normal text-xs">
              Term
            </TableHead>
            <TableHead className="w-16 text-xs font-semibold">
              Convert
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {paginatedTools.map((tool: any, index: number) => {
            const actualIndex = startIndex + index;
            const toolId = `tool-${actualIndex}`;
            const isSelected = selectedTools.has(toolId);

            const toolPart: ToolUIPart<UITools> = {
              type: `tool-${tool.toolName}` as any,
              toolCallId: tool.toolCallId,
              input: tool.input,
              state: "input-available" as const,
            };

            return (
              <TableRow
                key={toolId}
                className={
                  isSelected ? "bg-back-bg" : "hover:bg-elevated-subtle"
                }
              >
                <TableCell className="w-12">
                  <div className="flex items-center justify-center">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={(checked) =>
                        handleToolSelection(toolId, checked as boolean)
                      }
                      className="size-3.5 data-[state=checked]:border-transparent data-[state=checked]:bg-primary-active"
                    />
                  </div>
                </TableCell>

                <TableCell className="break-words whitespace-normal">
                  <ToolCellContent tool={tool} toolPart={toolPart} />
                </TableCell>

                <TableCell className="w-16">
                  <div className="flex items-center gap-0">
                    {(tool.toolName === "citeParagraph" ||
                      tool.toolName === "addComment") &&
                      (tool.input?.paragraphId || tool.input?.paragraphIds) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 hover:bg-back-bg"
                          onClick={async () => {
                            try {
                              const paragraphId =
                                tool.input?.paragraphId ||
                                tool.input?.paragraphIds?.[0];
                              await scrollAndSelectParagraph(paragraphId);
                            } catch (error) {
                              console.error(
                                "Failed to navigate to paragraph:",
                                error,
                              );
                            }
                          }}
                        >
                          <ArrowUpRight className="size-3 text-primary" />
                        </Button>
                      )}

                    {/* Quick apply button */}
                    {!(
                      tool.toolName === "citeParagraph" ||
                      tool.toolName === "addComment"
                    ) && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="size-6 p-0 hover:bg-green-50"
                          onClick={() => {
                            console.log("Debug - toolPart x:", toolPart);
                            handleModeSelection(
                              ChangeMode.NO_TRACKING,
                              toolPart,
                              ruleId,
                            );
                          }}
                        >
                          <Check className="size-3 text-green-800" />
                        </Button>

                        {/* 3-dot options menu */}
                        <DropdownMenu>
                          <DropdownMenuTrigger>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="size-6 p-0 hover:bg-back-bg"
                            >
                              <MoreVertical className="size-3 text-primary" />
                            </Button>
                          </DropdownMenuTrigger>

                          <DropdownMenuContent
                            align="end"
                            className="w-48"
                            side="bottom"
                            sideOffset={5}
                          >
                            {/* Show option */}
                            {(tool.input?.paragraphId ||
                              tool.input?.paragraphIds?.[0]) && (
                              <DropdownMenuItem
                                onClick={async () => {
                                  try {
                                    const paragraphId =
                                      tool.input?.paragraphId ||
                                      tool.input?.paragraphIds?.[0];
                                    await scrollAndSelectParagraph(paragraphId);
                                  } catch (error) {
                                    console.error(
                                      "Failed to navigate to paragraph:",
                                      error,
                                    );
                                  }
                                }}
                              >
                                <ArrowUpRight className="size-3 text-primary" />
                                Show
                              </DropdownMenuItem>
                            )}

                            <DropdownMenuSeparator />

                            {/* Apply options */}
                            <DropdownMenuItem
                              onClick={() =>
                                handleModeSelection(
                                  ChangeMode.TRACK_CHANGES,
                                  toolPart,
                                  ruleId,
                                )
                              }
                            >
                              Apply as tracked change
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                handleModeSelection(
                                  ChangeMode.NO_TRACKING_AND_COMMENT,
                                  toolPart,
                                  ruleId,
                                )
                              }
                            >
                              Apply with comment
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                handleModeSelection(
                                  ChangeMode.TRACK_AND_COMMENT,
                                  toolPart,
                                  ruleId,
                                )
                              }
                            >
                              Apply as tracked change with comment
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </>
                    )}

                    {showReorderListPreview(tool) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0 hover:bg-gray-100"
                        onClick={() => setViewToolId(toolId)}
                      >
                        <Eye className="h-3 w-3 text-gray-600" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {/* Pagination controls */}
      <TablePagination
        currentPage={currentPage}
        totalItems={tools.length}
        itemsPerPage={ITEMS_PER_PAGE}
        onPageChange={handlePageChange}
      />

      {/* Apply selected tools dropdown - moved below table */}
      {selectedTools.size > 0 && (
        <div className="mt-3 flex items-center justify-end gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" className="text-xs">
                Apply Changes ({selectedTools.size})
                <ChevronDownIcon className="size-2" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem
                onClick={() => handleApplySelected(ChangeMode.NO_TRACKING)}
                className="text-xs"
              >
                Apply
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleApplySelected(ChangeMode.TRACK_CHANGES)}
                className="text-xs"
              >
                Apply as Tracked Changes
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  handleApplySelected(ChangeMode.NO_TRACKING_AND_COMMENT)
                }
                className="text-xs"
              >
                Apply with Comment
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  handleApplySelected(ChangeMode.TRACK_AND_COMMENT)
                }
                className="text-xs"
              >
                Apply as Tracked with Comment
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
};
