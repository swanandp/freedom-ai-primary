import { run } from "../helper";
import { getParagraphByUniqueLocalId } from "./paragraph";
import { logException } from "@frontend/lib/sentry-utils";

/**
 * Type for tool inputs that may contain a paragraphId
 */
type ToolInputWithParagraphId = {
  paragraphId?: string;
  [key: string]: unknown;
};

/**
 * Scrolls to a specific paragraph in the Word document
 * @param paragraphId - The unique local ID of the paragraph to scroll to
 * @returns Promise that resolves when scrolling is complete
 */
export const scrollToParagraph = async (paragraphId: string) => {
  return run(async (context) => {
    // Get the paragraph by its unique local ID
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      paragraphId,
    ).unwrapOr(null);

    if (!paragraph) {
      throw new Error(`Paragraph with ID ${paragraphId} not found`);
    }

    // Get the range of the paragraph
    const range = paragraph.getRange("End");

    // Select the range to scroll to it
    range.select();

    await context.sync();

    return {
      success: true,
      message: `Scrolled to paragraph ${paragraphId}`,
    };
  }).catch((error: unknown) => {
    return {
      success: false,
      message: `Failed to scroll to paragraph: ${error instanceof Error ? error.message : String(error)}`,
    };
  });
};

/**
 * Safely scrolls to a paragraph with error handling and logging
 * @param toolInput - The tool input object that may contain a paragraphId
 * @param component - The name of the component calling this function (for logging)
 * @param action - The action being performed (for logging)
 * @returns Promise that resolves when scrolling is complete (or skipped if no paragraphId)
 */
export const scrollToToolParagraph = async (
  toolInput: ToolInputWithParagraphId | unknown,
  component: string,
  action: string,
): Promise<void> => {
  try {
    const input = toolInput as ToolInputWithParagraphId;
    const paragraphId = input?.paragraphId;

    if (paragraphId && typeof paragraphId === "string") {
      const result = await scrollToParagraph(paragraphId);

      if (!result.success) {
        logException(
          new Error(`Failed to scroll to paragraph: ${result.message}`),
          "Failed to scroll to paragraph",
          {
            component,
            action,
            extra: {
              paragraphId,
              result,
            },
          },
        );
      }
    }
  } catch (error) {
    logException(error, "Error scrolling to paragraph", {
      component,
      action,
      extra: {
        paragraphId: (toolInput as ToolInputWithParagraphId)?.paragraphId,
      },
    });
  }
};
