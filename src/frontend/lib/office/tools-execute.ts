import { ChangeMode, makeDocumentChange, withTrackingMode } from "./modes";

import {
  DoParagraphOperationInput,
  AddCommentInput,
  UpdateHeaderFooterInput,
  ClientTools,
  ParagraphOperationType,
} from "@shared/tools/tools";
import {
  _acceptAllSuggestions,
  _addToTable,
  _removeTableRow,
  _getTableData,
  _replaceParagraph,
  applyCommentsIfNeeded,
  extractParagraphFromHTMLString,
  getParagraphByUniqueLocalId,
  insertIntoPreviousList,
  insertIntoRange,
  insertIntoTable,
  isInsertingContinuingPreviousList,
  isParagraphFromTable,
  run,
} from "./word";
import { OfficeError } from "../error";
import { logException } from "../sentry-utils";
import {
  _convertParagraphsToList,
  _convertListToParagraphs,
  _updateListNumbering,
  _reorderList,
} from "./word/list";
import { replaceAllInDocument } from "./word/replace-all";

const addComment = async (input: AddCommentInput) => {
  return run(async (context) => {
    if (typeof input.commentId === "string") {
      // Reply
      const comments = context.document.body.getComments();
      comments.load("items");
      await context.sync();
      const comment = comments.items.find((c) => c.id === input.commentId);

      comment?.reply(input.content);
      await context.sync();

      return {
        success: true,
        message: "Reply added successfully",
      };
    }
    if (typeof input.paragraphId === "string") {
      const paragraph = await getParagraphByUniqueLocalId(
        context,
        input.paragraphId,
      ).unwrapOr(undefined);
      if (typeof paragraph === "undefined") {
        /**
         * record error properly
         */
        throw Error("Failed to get the comment");
      }

      paragraph.getRange().insertComment(input.content);
      await context.sync();
      return {
        success: true,
        message: "Comment added successfully",
      };
    }

    return {
      success: false,
      message: "Either commentId or paragraphId must be provided",
    };
  }).catch((error) => {
    /**
     * @todo record error properly
     */
    return {
      success: false,
      message:
        error instanceof OfficeError
          ? `Failed to add comment: ${error.message} (Code: ${error.code})`
          : `Failed to add comment: ${error.message}`,
    };
  });
};

const replaceParagraph = (
  input: DoParagraphOperationInput,
  mode: ChangeMode,
) => {
  return makeDocumentChange(
    async (context) =>
      await _replaceParagraph(context, input)
        .catch(async (_) => {
          logException(_, "Failed to replace paragraph", {
            component: "tools-execute",
            action: "replaceParagraph",
            extra: {
              input,
              mode,
            },
          });
          return {
            success: false,
            message: "Failed to replace paragraph",
          };
        })
        .then(() => {
          if (
            mode === ChangeMode.NO_TRACKING_AND_COMMENT ||
            mode === ChangeMode.TRACK_AND_COMMENT
          ) {
            return addComment({
              paragraphId: input.paragraphId as string,
              content: input.comment,
            });
          }
          return {
            success: true,
            message: "Paragraph replaced successfully",
          };
        })
        .catch((error) => {
          /**
           * @todo record error properly
           */
          console.log("Failed to replace paragraph", error);
          return {
            success: false,
            message: `Failed to replace paragraph: ${error instanceof Error ? error.message : "Unknown error"}`,
          };
        }),
  );
};

const deleteParagraph = async (
  input: DoParagraphOperationInput,
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    if (
      mode === ChangeMode.NO_TRACKING_AND_COMMENT ||
      mode === ChangeMode.TRACK_AND_COMMENT
    ) {
      await addComment({
        paragraphId: input.paragraphId as string,
        content: input.comment,
      }).catch((_) => {
        /**
         * @todo record error properly
         */
      });
    }
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      input.paragraphId as string,
    ).unwrapOr(undefined);

    if (typeof paragraph === "undefined") {
      /**
       * record error properly
       */
      return {
        success: false,
        message: "Failed to get the paragraph to delete",
      };
    }
    const range = paragraph.getRange("Whole");
    await context.sync();

    range.delete();

    await context.sync();
    return {
      success: true,
      message: "Paragraph deleted successfully",
    };
  });
};

const insertHTML = async (
  input: DoParagraphOperationInput,
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    const paragraphs = extractParagraphFromHTMLString(input.newContent || "");
    // default
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      input.paragraphId as string,
    ).unwrapOr(null);
    if (Boolean(paragraph)) {
      // Check if inserting into a list
      const isInList = await isInsertingContinuingPreviousList(
        context,
        input.paragraphId as string,
      ).unwrapOr(false);

      if (isInList) {
        await insertIntoPreviousList(context, mode, paragraphs, input);
        return {
          success: true,
          message: "Paragraph inserted into list successfully",
        };
      }

      const isTable = await isParagraphFromTable(context, paragraph);

      if (isTable) {
        await insertIntoTable(context, mode, paragraphs, input);
        return {
          success: true,
          message: "Paragraph inserted into table successfully",
        };
      }

      // Default insertion
      return insertIntoRange(context, mode, input, paragraphs);
    } else {
      console.error("Paragraph not found for insertion");
      return {
        success: false,
        message: "Paragraph not found for insertion",
      };
    }
  });
};

const doParagraphOperation = (
  input: ClientTools["doParagraphOperation"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["doParagraphOperation"]["output"]> => {
  if (input.operation === ParagraphOperationType.Replace) {
    return replaceParagraph(input, mode);
  }
  if (input.operation === ParagraphOperationType.Delete) {
    return deleteParagraph(input, mode);
  }
  if (input.operation === ParagraphOperationType.Insert) {
    return insertHTML(input, mode);
  }

  return Promise.resolve({
    success: false,
    message: "Unsupported paragraph operation",
  });
};

const acceptAllSuggestions = (
  _: ClientTools["acceptAllSuggestions"]["input"],
) => {
  return run(async (context) => {
    return _acceptAllSuggestions(context).then(() => {
      return {
        success: true,
        message: "All changes accepted successfully",
      };
    });
  });
};

// Always use primary headers and footers
const getHeaderFooterType = (): Word.HeaderFooterType => {
  return Word.HeaderFooterType.primary;
};

// Helper function to ensure primary headers/footers are used
const enablePrimaryHeaderFooters = (sections: Word.Section[]): void => {
  try {
    for (const section of sections) {
      // Access the page setup for each section (using type assertion for preview API)
      const pageSetup = (section as any).pageSetup;

      // Disable first page and even pages header/footer to use primary
      pageSetup.differentFirstPageHeaderFooter = false;
      pageSetup.oddAndEvenPagesHeaderFooter = false;
    }
  } catch (error) {
    console.warn("Failed to configure primary headers/footers:", error);
    // Don't throw error as this is not critical
  }
};

// Helper function to get all sections in the document
const getAllSections = async (
  context: Word.RequestContext,
): Promise<Word.Section[]> => {
  const allSections = context.document.sections;
  allSections.load("items");
  await context.sync();

  if (allSections.items.length === 0) {
    throw new Error("No sections found in the document");
  }

  return Array.from(allSections.items);
};

// Helper function to apply font styling to a range
const applyFontStyling = async (
  range: Word.Range,
  input: UpdateHeaderFooterInput,
) => {
  try {
    // Load the range properties to ensure they're available
    range.load(["text", "font"]);
    await range.context.sync();

    // Apply font family if specified
    if (input.fontFamily) {
      range.font.name = input.fontFamily;
    }

    // Apply font size if specified (and not 0)
    if (input.fontSize && input.fontSize > 0) {
      range.font.size = input.fontSize;
    }

    // Apply font styles if specified
    if (input.fontStyle) {
      if (typeof input.fontStyle.bold === "boolean") {
        range.font.bold = input.fontStyle.bold;
      }
      if (typeof input.fontStyle.italic === "boolean") {
        range.font.italic = input.fontStyle.italic;
      }
      if (typeof input.fontStyle.underline === "boolean") {
        range.font.underline = input.fontStyle.underline ? "Single" : "None";
      }
    }
  } catch (error) {
    console.warn("Failed to apply font styling:", error);
    // Don't throw error as styling is optional
  }
};

const headerFooterOperationForSection = async (
  section: Word.Section,
  input: UpdateHeaderFooterInput,
) => {
  const headerOrFooter =
    input.elementType === "header"
      ? section.getHeader(getHeaderFooterType())
      : section.getFooter(getHeaderFooterType());

  if (input.operation === "remove") {
    headerOrFooter.clear();
  } else if (input.operation === "add" || input.operation === "update") {
    // Set alignment based on user preference or default to left
    const alignment = input.alignment || "left";
    let wordAlignment: Word.Alignment;

    switch (alignment) {
      case "center":
        wordAlignment = Word.Alignment.centered;
        break;
      case "right":
        wordAlignment = Word.Alignment.right;
        break;
      case "left":
      default:
        wordAlignment = Word.Alignment.left;
        break;
    }

    if (input.content) {
      // Content provided - clear and insert new content with alignment
      headerOrFooter.clear();
      const range = headerOrFooter.insertText(
        input.content,
        Word.InsertLocation.start,
      );

      // Apply styling to the inserted text
      await applyFontStyling(range, input);

      // Set alignment on the paragraph
      const paragraph = range.paragraphs.getFirst();
      paragraph.alignment = wordAlignment;
    } else {
      // No content provided - styling-only update
      // Get existing content and apply styling and alignment
      const paragraphs = headerOrFooter.paragraphs;
      paragraphs.load("items");
      await headerOrFooter.context.sync();

      if (paragraphs.items.length > 0) {
        // Apply styling and alignment to all paragraphs
        for (let i = 0; i < paragraphs.items.length; i++) {
          const paragraph = paragraphs.items[i];
          const range = paragraph.getRange();

          // Load range properties
          range.load(["text", "font"]);
          await range.context.sync();

          // Apply font styling to the paragraph range
          await applyFontStyling(range, input);

          // Load font properties again to see if they changed
          range.load(["font"]);
          await range.context.sync();

          // Apply alignment
          paragraph.alignment = wordAlignment;

          // Load paragraph properties to see if alignment changed
          paragraph.load(["alignment"]);
          await paragraph.context.sync();
        }
      }
    }
  }
};

// Generic function to handle header/footer operations
const handleHeaderFooterOperation = async (
  context: Word.RequestContext,
  input: UpdateHeaderFooterInput,
) => {
  try {
    // Validate input for add operations (content required)
    if (input.operation === "add" && !input.content) {
      throw new Error("Content is required for add operations");
    }

    // For update operations, content is optional (can be styling-only update)
    if (
      input.operation === "update" &&
      !input.content &&
      !input.alignment &&
      !input.fontFamily &&
      (!input.fontSize || input.fontSize === 0) &&
      !input.fontStyle
    ) {
      throw new Error(
        "Either content, alignment, or font styling must be provided for update operations",
      );
    }

    // Get all sections in the document
    const sections = await getAllSections(context);

    // Ensure primary headers/footers are used
    enablePrimaryHeaderFooters(sections);
    await context.sync();

    let operationCount = 0;
    for (const section of sections) {
      await headerFooterOperationForSection(section, input);
      operationCount++;
    }
    await context.sync();

    const elementType = input.elementType;
    const operationText =
      input.operation === "remove"
        ? "removed"
        : input.operation === "add"
          ? "added"
          : "updated";

    let message = `${operationCount} ${elementType}(s) ${operationText} successfully`;

    return {
      success: true,
      message,
    };
  } catch (error) {
    const elementType = input.elementType;
    return {
      success: false,
      message: `Failed to ${input.operation} ${elementType}: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
};

// Main function that follows the same pattern as doParagraphOperation
// Takes input and mode as separate parameters
const updateHeaderFooter = (input: UpdateHeaderFooterInput, _: ChangeMode) => {
  return makeDocumentChange(async (context) => {
    return await handleHeaderFooterOperation(context, input);
  });
};

const getHyperlinks = async (input: ClientTools["getHyperlinks"]["input"]) => {
  return run(async (context) => {
    let range: Word.Range;
    if (typeof input.paragraphId === "string") {
      const paragraph = await getParagraphByUniqueLocalId(
        context,
        input.paragraphId,
      ).unwrapOr(null);
      if (paragraph === null) {
        return {
          success: false,
          message: "Failed to get the paragraph",
        };
      }
      range = paragraph.getRange("Whole");
    } else {
      range = context.document.body.getRange("Whole");
    }

    const hyperlinks = range.getHyperlinkRanges();
    hyperlinks.load("items");
    await context.sync();

    if (hyperlinks.items.length === 0) {
      return {
        success: true,
        message: "No hyperlinks found in the document",
        hyperlinks: [],
      };
    }

    // Load basic properties
    hyperlinks.items.forEach((link) => {
      link.load("text,hyperlink");
    });
    await context.sync();

    // For each hyperlink, get the paragraph it belongs to
    const result = [];
    for (let i = 0; i < hyperlinks.items.length; i++) {
      const link = hyperlinks.items[i];
      try {
        // Get the paragraph that contains this hyperlink
        const paragraph = link.getRange().paragraphs.getFirst();
        paragraph.load("uniqueLocalId");
        await context.sync();

        result.push({
          text: link.text,
          url: link.hyperlink, // Note: Word.js uses 'hyperlink' property but we expose it as 'url'
          paragraphId: paragraph.uniqueLocalId,
        });
      } catch (error) {
        console.error(`Error processing hyperlink ${i + 1}:`, error);
        result.push({
          text: link.text || "unknown",
          url: link.hyperlink || "unknown",
          paragraphId: "error",
        });
      }
    }

    return {
      success: true,
      hyperlinks: result,
    };
  }).catch((error) => {
    logException(error, "Failed to get hyperlinks", {
      component: "tools-execute",
      action: "getHyperlinks",
      extra: {
        input,
      },
    });
    return {
      success: false,
      message: `Failed to get hyperlinks: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  });
};

const removeHyperlink = async (
  input: ClientTools["removeHyperlink"]["input"],
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      input.paragraphId,
    ).unwrapOr(null);
    if (paragraph === null) {
      return {
        success: false,
        message: "Failed to get the paragraph",
      };
    }

    const range = paragraph.getRange("Whole");
    const hyperlinks = range.getHyperlinkRanges();
    hyperlinks.load("items");
    await context.sync();

    const linkToRemove = hyperlinks.items.find(
      (link) => link.hyperlink === input.url,
    );

    if (linkToRemove) {
      // Get the text content of the hyperlink before removing it
      linkToRemove.load("text");
      await context.sync();
      const linkText = linkToRemove.text;

      // Add comment to the specific hyperlink range before modifying it
      await applyCommentsIfNeeded(
        context,
        mode,
        { paragraphId: input.paragraphId, comment: input.comment },
        linkToRemove,
      );

      // Replace the hyperlink with plain text (keeping the text content)
      linkToRemove.insertText(linkText, Word.InsertLocation.replace);
      await context.sync();

      return {
        success: true,
        message: "Hyperlink removed successfully",
      };
    }

    return {
      success: false,
      message: "Hyperlink not found",
    };
  }).catch((error) => {
    logException(error, "Failed to remove hyperlink", {
      component: "tools-execute",
      action: "removeHyperlink",
      extra: {
        input,
        mode,
      },
    });
    return {
      success: false,
      message: `Failed to remove hyperlink: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  });
};

const addHyperlink = async (
  input: ClientTools["addHyperlink"]["input"],
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    const selection = context.document.getSelection();
    selection.load(["text", "paragraphs"]);
    await context.sync();

    const inputText = input.text.trim();
    let textRange: Word.Range;

    // Fall back to single paragraph approach
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      input.paragraphId,
    ).unwrapOr(null);
    if (paragraph === null) {
      return {
        success: false,
        message: "Failed to get the paragraph",
      };
    }

    const range = paragraph.getRange("Whole");

    // Get the paragraph content to check if the entire paragraph is selected
    const contentRange = paragraph.getRange("Content");
    contentRange.load("text");
    await context.sync();

    const paragraphText = contentRange.text.trim();

    // Check if the input text matches the entire paragraph content
    if (inputText === paragraphText) {
      // If the entire paragraph content is selected, use the content range
      textRange = contentRange;
    } else {
      // Search for the specific text to hyperlink
      const searchResults = range.search(input.text);
      searchResults.load("items");
      await context.sync();

      if (searchResults.items.length === 0) {
        return {
          success: false,
          message: `Text "${input.text}" not found in the paragraph`,
        };
      }

      // Use the first match
      textRange = searchResults.items[0];
    }

    // Add comment before creating the hyperlink
    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId: input.paragraphId, comment: input.comment },
      textRange,
    );

    // Create the hyperlink using Word.js API
    try {
      const htmlContent = `<a href="${input.url}">${input.text}</a>`;
      textRange.insertHtml(htmlContent, Word.InsertLocation.replace);
      await context.sync();
    } catch (error) {
      console.error("Error adding hyperlink:", error);
    }

    return {
      success: true,
      message: "Hyperlink added successfully",
    };
  }).catch((error) => {
    logException(error, "Failed to add hyperlink", {
      component: "tools-execute",
      action: "addHyperlink",
      extra: {
        input,
        mode,
      },
    });
    return {
      success: false,
      message: `Failed to add hyperlink: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  });
};

const addToTable = async (
  input: ClientTools["addToTable"]["input"],
  mode: ChangeMode,
) => {
  return _addToTable(input, mode);
};

const removeTableRow = async (
  input: ClientTools["removeTableRow"]["input"],
  mode: ChangeMode,
) => {
  return _removeTableRow(input, mode);
};

const getTableData = async (input: ClientTools["getTableData"]["input"]) => {
  return _getTableData(input);
};

const getParagraphFormatting = async (
  input: ClientTools["getParagraphFormatting"]["input"],
) => {
  return run(async (context) => {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      input.paragraphId,
    ).unwrapOr(null);

    if (paragraph === null) {
      return {
        success: false,
        message: "Failed to get the paragraph",
      };
    }
    paragraph.load([
      "alignment",
      "isListItem",
      "listItemOrNullObject/level",
      "listItemOrNullObject/listString",
      "style",
    ]);

    const range = paragraph.getRange("Start");
    range.load([
      "font/bold",
      "font/name",
      "font/size",
      "font/strikeThrough",
      "font/underline",
    ]);
    await context.sync();

    return {
      success: true,
      paragraph: {
        font: {
          bold: range.font.bold,
          name: range.font.name,
          size: range.font.size,
          strikeThrough: range.font.strikeThrough,
          underline: range.font.underline,
        },
        alignment: paragraph.alignment,
        isListItem: paragraph.isListItem,
        listLevel: paragraph.isListItem
          ? paragraph.listItemOrNullObject.level
          : null,
        listString: paragraph.isListItem
          ? paragraph.listItemOrNullObject.listString
          : null,
        style: paragraph.style,
      },
    };
  }).catch((error) => {
    console.error("Error getting paragraph formatting:", error);
    return {
      success: false,
      message: `Error getting paragraph formatting: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  });
};

const formatParagraph = async (
  input: ClientTools["formatParagraph"]["input"],
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      input.paragraphId,
    ).unwrapOr(null);

    if (paragraph === null) {
      return {
        success: false,
        message: "Failed to get the paragraph",
      };
    }

    // Filter out null values from font object to match FontUpdateData type
    const font = input.font
      ? Object.fromEntries(
          Object.entries(input.font).filter(([_, value]) => value !== null),
        )
      : undefined;

    const updatedProperties = {
      ...(input.alignment && { alignment: input.alignment }),
      ...(font && { font }),
      ...(input.style && { style: input.style }),
    };

    paragraph.set(updatedProperties);
    await context.sync();

    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId: input.paragraphId, comment: input.comment },
      paragraph.getRange("Whole"),
    );
    return {
      success: true,
      message: "Paragraph formatted successfully",
    };
  }).catch((error) => {
    console.error("Error formatting paragraph:", error);
  });
};

/**
 * Split text into chunks to avoid Office.js limitations
 */
function* splitIntoChunks(text: string, chunkSize: number): Generator<string> {
  for (let i = 0; i < text.length; i += chunkSize) {
    yield text.substring(i, i + chunkSize);
  }
}

const formatRange = async (
  input: ClientTools["formatRange"]["input"],
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      input.paragraphId,
    ).unwrapOr(null);

    if (paragraph === null) {
      return {
        success: false,
        message: "Failed to get the paragraph",
      };
    }

    const range = paragraph.getRange("Whole");
    const searchText = input.text.trim();

    // If the search text is too long, we need to use a different approach
    if (searchText.length > 250) {
      return await formatRangeWithChunking(
        context,
        paragraph,
        searchText,
        input,
        mode,
      );
    }

    // Search for the specific text within the paragraph
    const searchResults = range.search(searchText, {
      matchCase: input.matchCase || false,
      matchWholeWord: input.matchWholeWord || false,
    });
    searchResults.load("items");
    await context.sync();

    if (searchResults.items.length === 0) {
      return {
        success: false,
        message: `Text "${searchText}" not found in the paragraph`,
      };
    }

    // Filter out null values from font object to match FontUpdateData type
    const font = input.font
      ? Object.fromEntries(
          Object.entries(input.font).filter(([_, value]) => value !== null),
        )
      : undefined;

    // Apply formatting to all found ranges
    for (const textRange of searchResults.items) {
      if (font) {
        textRange.font.set(font);
      }
    }

    await context.sync();

    // Add comment to the first found range
    const firstRange = searchResults.items[0];
    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId: input.paragraphId, comment: input.comment },
      firstRange,
    );

    return {
      success: true,
      message: `Successfully formatted ${searchResults.items.length} occurrence(s) of "${searchText}"`,
    };
  }).catch((error) => {
    console.error("Error formatting range:", error);
    return {
      success: false,
      message: `Error formatting range: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  });
};

/**
 * Handle formatting for long text by using chunking approach
 */
const formatRangeWithChunking = async (
  context: Word.RequestContext,
  paragraph: Word.Paragraph,
  searchText: string,
  input: ClientTools["formatRange"]["input"],
  mode: ChangeMode,
) => {
  const range = paragraph.getRange("Whole");
  let workingRange = range;
  let totalFormatted = 0;
  let foundAny = false;

  // Filter out null values from font object to match FontUpdateData type
  const font = input.font
    ? Object.fromEntries(
        Object.entries(input.font).filter(([_, value]) => value !== null),
      )
    : undefined;

  // Process the search text in chunks
  for (const chunk of splitIntoChunks(searchText, 250)) {
    if (chunk === "") continue;

    try {
      // Search for the chunk in the working range
      const searchResults = workingRange.search(chunk, {
        matchCase: input.matchCase || false,
        matchWholeWord: false, // Use false for chunks to avoid word boundary issues
      });
      searchResults.load("items");
      await context.sync();

      if (searchResults.items.length > 0) {
        foundAny = true;

        // Apply formatting to all found ranges for this chunk
        for (const textRange of searchResults.items) {
          if (font) {
            textRange.font.set(font);
          }
          totalFormatted++;
        }

        // Update working range to continue searching after the last found range
        const lastRange = searchResults.items[searchResults.items.length - 1];
        workingRange = lastRange
          .getRange("End")
          .expandTo(workingRange.getRange("After"));
      }
    } catch (error) {
      console.warn(`Failed to search for chunk: "${chunk}"`, error);
      // Continue with other chunks even if one fails
    }
  }

  await context.sync();

  if (!foundAny) {
    return {
      success: false,
      message: `Text "${searchText}" not found in the paragraph`,
    };
  }

  // Add comment to the paragraph since we can't pinpoint a specific range
  await applyCommentsIfNeeded(
    context,
    mode,
    { paragraphId: input.paragraphId, comment: input.comment },
    paragraph.getRange("Whole"),
  );

  return {
    success: true,
    message: `Successfully formatted ${totalFormatted} occurrence(s) of text chunks from "${searchText}"`,
  };
};

const formatRangeAll = async (
  input: ClientTools["formatRangeAll"]["input"],
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    const searchText = input.text.trim();

    // If the search text is too long, we need to use chunking
    if (searchText.length > 250) {
      return await formatRangeAllWithChunking(context, searchText, input, mode);
    }

    // Search for the text across the entire document (like replaceAllInDocument)
    const body = context.document.body;
    const searchResults = body.search(searchText, {
      matchCase: input.matchCase || false,
      matchWholeWord: input.matchWholeWord || false,
    });
    searchResults.load("items");
    await context.sync();

    if (searchResults.items.length === 0) {
      return {
        success: false,
        message: `Text "${searchText}" not found in the document`,
      };
    }

    // Filter out null values from font object to match FontUpdateData type
    const font = input.font
      ? Object.fromEntries(
          Object.entries(input.font).filter(([_, value]) => value !== null),
        )
      : undefined;

    // Apply formatting to all found ranges in a single loop (like replaceAllInDocument)
    for (const textRange of searchResults.items) {
      if (font) {
        textRange.font.set(font);
      }
    }

    await context.sync();

    // Add comment to the first found range
    const firstRange = searchResults.items[0];
    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId: "document-wide", comment: input.comment },
      firstRange,
    );

    return {
      success: true,
      message: `Successfully formatted ${searchResults.items.length} occurrence(s) of "${searchText}" across the document`,
    };
  }).catch((error) => {
    console.error("Error formatting range all:", error);
    return {
      success: false,
      message: `Error formatting range all: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  });
};

/**
 * Handle formatting for long text across the document using chunking approach (optimized)
 */
const formatRangeAllWithChunking = async (
  context: Word.RequestContext,
  searchText: string,
  input: ClientTools["formatRangeAll"]["input"],
  mode: ChangeMode,
) => {
  const body = context.document.body;
  let totalFormatted = 0;
  let foundAny = false;

  // Filter out null values from font object to match FontUpdateData type
  const font = input.font
    ? Object.fromEntries(
        Object.entries(input.font).filter(([_, value]) => value !== null),
      )
    : undefined;

  // Process the search text in chunks
  for (const chunk of splitIntoChunks(searchText, 250)) {
    if (chunk === "") continue;

    try {
      // Search for the chunk across the entire document
      const searchResults = body.search(chunk, {
        matchCase: input.matchCase || false,
        matchWholeWord: false, // Use false for chunks to avoid word boundary issues
      });
      searchResults.load("items");
      await context.sync();

      if (searchResults.items.length > 0) {
        foundAny = true;

        // Apply formatting to all found ranges for this chunk
        for (const textRange of searchResults.items) {
          if (font) {
            textRange.font.set(font);
          }
          totalFormatted++;
        }
      }
    } catch (error) {
      console.warn(`Failed to search for chunk in document: "${chunk}"`, error);
      // Continue with other chunks even if one fails
    }
  }

  await context.sync();

  if (!foundAny) {
    return {
      success: false,
      message: `Text "${searchText}" not found in the document`,
    };
  }

  // Add comment to the document body since we can't pinpoint a specific range
  await applyCommentsIfNeeded(
    context,
    mode,
    { paragraphId: "document-wide", comment: input.comment },
    body.getRange("Whole"),
  );

  return {
    success: true,
    message: `Successfully formatted ${totalFormatted} occurrence(s) of text chunks from "${searchText}" across the document`,
  };
};

const convertParagraphsToList = async (
  input: ClientTools["convertParagraphsToList"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["convertParagraphsToList"]["output"]> => {
  return makeDocumentChange(async (context) => {
    const result = await _convertParagraphsToList(context, input, mode);
    return result;
  });
};

const convertListToParagraphs = async (
  input: ClientTools["convertListToParagraphs"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["convertListToParagraphs"]["output"]> => {
  return makeDocumentChange(async (context) => {
    const result = await _convertListToParagraphs(context, input, mode);
    return result;
  });
};

const updateListNumbering = async (
  input: ClientTools["updateListNumbering"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["updateListNumbering"]["output"]> => {
  return makeDocumentChange(async (context) => {
    const result = await _updateListNumbering(context, input, mode);
    return result;
  });
};

const reorderList = async (
  input: ClientTools["reorderList"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["reorderList"]["output"]> => {
  return makeDocumentChange(async (context) => {
    const result = await _reorderList(context, input, mode);
    return result;
  });
};

const findAndReplaceAll = async (
  input: ClientTools["findAndReplaceAll"]["input"],
  mode: ChangeMode,
) => {
  // Handle tracked changes mode
  if (
    mode === ChangeMode.TRACK_CHANGES ||
    mode === ChangeMode.TRACK_AND_COMMENT
  ) {
    return withTrackingMode(Word.ChangeTrackingMode.trackAll, async () => {
      try {
        const result = await replaceAllInDocument(
          input.searchText,
          input.replaceText,
          {
            matchCase: input.matchCase ?? false,
            matchWholeWord: input.matchWholeWord ?? false,
            matchWildcards: input.matchWildcards ?? false,
            addComment: mode === ChangeMode.TRACK_AND_COMMENT,
            commentText: input.comment,
          },
        );

        return result;
      } catch (error) {
        logException(error, "Failed to find and replace all", {
          component: "tools-execute",
          action: "findAndReplaceAll",
          extra: {
            input,
            mode,
          },
        });
        return {
          success: false,
          message: "Failed to find and replace all",
          replacementsCount: 0,
        };
      }
    });
  }

  // Handle non-tracking modes
  return makeDocumentChange(async () => {
    try {
      const result = await replaceAllInDocument(
        input.searchText,
        input.replaceText,
        {
          matchCase: input.matchCase ?? false,
          matchWholeWord: input.matchWholeWord ?? false,
          matchWildcards: input.matchWildcards ?? false,
          addComment: mode === ChangeMode.NO_TRACKING_AND_COMMENT,
          commentText: input.comment,
        },
      );

      return result;
    } catch (error) {
      logException(error, "Failed to find and replace all", {
        component: "tools-execute",
        action: "findAndReplaceAll",
        extra: {
          input,
          mode,
        },
      });
      return {
        success: false,
        message: "Failed to find and replace all",
        replacementsCount: 0,
      };
    }
  });
};

export {
  doParagraphOperation,
  addComment,
  acceptAllSuggestions,
  formatParagraph,
  formatRange,
  formatRangeAll,
  addToTable,
  removeTableRow,
  updateHeaderFooter,
  removeHyperlink,
  addHyperlink,
  getHyperlinks,
  getTableData,
  getParagraphFormatting,
  convertParagraphsToList,
  convertListToParagraphs,
  updateListNumbering,
  reorderList,
  findAndReplaceAll,
};
