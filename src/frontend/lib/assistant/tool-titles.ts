import { ClientTools } from "@shared/tools/tools";

export type ToolName = keyof ClientTools;

// Shared tool titles mapping used by both tool headers and reasoning sanitization
export const toolTitles: Record<ToolName, string> = {
  doParagraphOperation: "Update Paragraph",
  addComment: "Add Comment",
  acceptAllSuggestions: "Accept All Suggestions",
  updateHeaderFooter: "Update Header-Footer",
  getHyperlinks: "Get Hyperlinks",
  removeHyperlink: "Remove Hyperlink",
  addHyperlink: "Add Hyperlink",
  addToTable: "Add to Table",
  removeTableRow: "Remove Table Row",
  getTableData: "Get Table Data",
  formatParagraph: "Format Paragraph",
  formatRange: "Format Range",
  formatRangeAll: "Format Range All",
  getParagraphFormatting: "Get Paragraph Formatting",
  citeParagraph: "Cite Paragraph",
  convertParagraphsToList: "Add to List",
  convertListToParagraphs: "Convert List to Paragraphs",
  updateListNumbering: "Update List Numbering",
  reorderList: "Reorder List",
  findAndReplaceAll: "Find and Replace All",
} as const;

// Get tool title for a given tool name
export const getToolTitle = (toolName: ToolName): string => {
  return toolTitles[toolName] || toolName;
};
