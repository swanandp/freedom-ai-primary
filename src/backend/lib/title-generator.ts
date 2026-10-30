/**
 * Utility functions for generating conversation titles
 */

/**
 * Generates a conversation title from the first user message
 * @param message The first user message
 * @returns A title with max 50 characters followed by ellipsis if truncated
 */
export function generateConversationTitle(message: string): string {
  // Clean the message by removing extra whitespace and newlines
  const cleanedMessage = message.trim().replace(/\s+/g, " ");

  // If message is 50 characters or less, return as is
  if (cleanedMessage.length <= 50) {
    return cleanedMessage;
  }

  // Truncate to 47 characters and add ellipsis (3 chars) = 50 total
  return cleanedMessage.substring(0, 47) + "...";
}

/**
 * Extracts text content from a UIMessage
 * @param message The UIMessage to extract text from
 * @returns The text content of the message
 */
export function extractTextFromMessage(message: { parts: any[] }): string {
  // Handle different message part types
  for (const part of message.parts) {
    if (typeof part === "string") {
      return part;
    }
    if (part && typeof part === "object" && part.text) {
      return part.text;
    }
    if (part && typeof part === "object" && part.content) {
      return part.content;
    }
  }

  return "";
}
