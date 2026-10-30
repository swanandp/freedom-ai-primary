import { run } from "../helper";

declare const Word: any;

export interface ReplaceAllOptions {
  matchCase?: boolean;
  matchWholeWord?: boolean;
  matchWildcards?: boolean;
  addComment?: boolean;
  commentText?: string;
}

export interface ReplaceAllResult {
  success: boolean;
  message: string;
  replacementsCount: number;
  error?: string;
}

/**
 * Find and replace all occurrences of text in the document
 * This function provides proper case sensitivity and whole word matching
 */
export const replaceAllInDocument = async (
  searchText: string,
  replaceText: string,
  options: ReplaceAllOptions = {},
): Promise<ReplaceAllResult> => {
  const {
    matchCase = false,
    matchWholeWord = false,
    matchWildcards = false,
    addComment = false,
    commentText = "",
  } = options;

  return run(async (context) => {
    try {
      // Get the document body
      const body = context.document.body;
      body.load("text");
      await context.sync();

      // Search for all occurrences
      const searchResults = body.search(searchText, {
        matchCase,
        matchWholeWord,
        matchWildcards,
      });

      searchResults.load("items");
      await context.sync();

      const items = searchResults.items;
      let replacementsCount = 0;

      // Process replacements in reverse order to maintain positions
      for (let i = items.length - 1; i >= 0; i--) {
        try {
          const range = items[i];
          // Use insertText with replace to ensure tracked changes are properly created
          range.insertText(replaceText, Word.InsertLocation.replace);

          // Add comment for each replacement if requested
          if (addComment && commentText) {
            try {
              // Add comment to the range where the replacement occurred
              range.insertComment(commentText);
            } catch (commentError) {
              console.warn(
                `Failed to add comment for replacement ${i + 1}:`,
                commentError,
              );
              // Continue with other replacements even if comment fails
            }
          }

          replacementsCount++;
        } catch (error) {
          console.warn(`Failed to replace occurrence ${i + 1}:`, error);
          // Continue with other replacements even if one fails
        }
      }

      await context.sync();

      return {
        success: true,
        message: `Successfully replaced ${replacementsCount} occurrence(s) of "${searchText}" with "${replaceText}"`,
        replacementsCount,
      };
    } catch (error) {
      console.error("Replace all operation failed:", error);
      return {
        success: false,
        message: `Failed to replace text: ${error instanceof Error ? error.message : "Unknown error"}`,
        replacementsCount: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  });
};
