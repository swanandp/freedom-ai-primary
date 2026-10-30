import { toolTitles, ToolName } from "./tool-titles";

/**
 * Sanitizes reasoning text by replacing internal tool names with user-friendly descriptions
 * This ensures users see natural language instead of technical function names
 */
export const sanitizeReasoningText = (text: string): string => {
  if (!text) return "";

  // Early return if no tool names are likely present (performance optimization)
  // Generate regex from ToolName type to ensure all tools are included
  const toolNames = Object.keys(toolTitles) as ToolName[];
  const toolNamesRegex = new RegExp(toolNames.join("|"), "i");
  const hasToolNames = toolNamesRegex.test(text);
  if (!hasToolNames) return text;

  let sanitizedText = text;

  // Replace tool names with user-friendly descriptions using the shared mapping
  // This automatically includes all tools from the ToolName type - no manual maintenance needed!
  Object.entries(toolTitles).forEach(([toolName, description]) => {
    // Convert title case to lowercase for reasoning text (e.g., "Update Paragraph" -> "update paragraph")
    const userFriendlyName = description.toLowerCase();
    // Replace tool names with or without prefixes (like default_api.toolName or just toolName)
    const regex = new RegExp(`\\b(\\w+\\.)?${toolName}\\b`, "gi");
    sanitizedText = sanitizedText.replace(regex, userFriendlyName);
  });

  return sanitizedText;
};
