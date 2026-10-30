import { run } from "../helper";
import { OfficeError, OfficeErrorCode } from "@frontend/lib/error";

/**
 * Get the first few paragraphs of the document as context for LLM
 * @param maxParagraphs Maximum number of paragraphs to extract (default: 3)
 * @param maxLength Maximum total length of the context (default: 1000 characters)
 * @returns Promise<string> The document context from first paragraphs
 */
export const getDocumentContext = async (
  maxParagraphs: number = 3,
  maxLength: number = 1000,
): Promise<string> => {
  return await run(async (context) => {
    try {
      // Get the document body paragraphs
      const paragraphs = context.document.body.paragraphs;
      paragraphs.load(["text"]);
      await context.sync();

      let contextText = "";
      let paragraphCount = 0;

      // Extract first few paragraphs
      for (
        let i = 0;
        i < paragraphs.items.length && paragraphCount < maxParagraphs;
        i++
      ) {
        const paragraph = paragraphs.items[i];
        const text = paragraph.text.trim();

        // Skip empty paragraphs
        if (text.length === 0) {
          continue;
        }

        // Add paragraph to context
        if (contextText.length > 0) {
          contextText += "\n\n";
        }
        contextText += text;
        paragraphCount++;

        // Check if we've reached the max length
        if (contextText.length >= maxLength) {
          break;
        }
      }

      // If we have content but it's longer than maxLength, truncate it
      if (contextText.length > maxLength) {
        contextText = contextText.substring(0, maxLength) + "...";
      }

      return contextText || "No content found in document";
    } catch (error) {
      console.error("Failed to get document context:", error);
      throw new OfficeError({
        code: OfficeErrorCode.UNKNOWN,
        message: "Failed to get document context",
        cause: error,
      });
    }
  });
};
