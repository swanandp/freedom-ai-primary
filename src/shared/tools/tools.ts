import { InferUITools, tool } from "ai";
import { z } from "zod";
import {
  commentSchema,
  fontUpdateSchema,
  listNumberingSchema,
  paragraphSchema,
} from "@shared/tools/schema";

export enum ParagraphOperationType {
  Replace = "replace",
  Delete = "delete",
  Insert = "insert",
}

const doParagraphOperationInputSchema = z.object({
  operation: z
    .enum(ParagraphOperationType)
    .describe("The operation to perform."),
  paragraphId: z
    .string()
    .describe(
      "The ID of the paragraph. This is the reference to id attribute in the <p> tag. Since you are an experienced lawyer you know the importance of placing the clauses and paragraphs in the right places, since it affects the interpretation massively. The ID of the paragraph. This is the reference to id attribute in the <p> tag. Since you are an experienced lawyer you know the importance of placing the clauses and paragraphs in the right places, since it affects the interpretation massively. Its critical that you ensure that the changes are made in the right place.  Do not add clauses in table of content and vice versa.",
    ),
  newContent: z
    .string()
    .optional()
    .describe(
      "The new content that needs to be replaced with. Required for replace operation. This should strictly be a text without any xml or html tags for all operations other than insert. For insert operation newContent must be a valid html string and must not contain any INVALID html tags. In insert operation, always use formatting from <document-styles> tag to apply the same formatting as the reference body paragraph. While inserting to a list item, include the list marker (e.g., '(a)', '1.', '•') in the data-marker attribute and the list level (0 for top level, 1 for first indent, etc.) in the data-level attribute of the <p> tag, but do NOT include the marker in the text content itself. DO NOT include HTML tags in replace or delete operations. This is mission CRITICAL to ensure the document structure remains intact.",
    ),
  location: z
    .enum(["Before", "After"])
    .optional()
    .describe(
      "The location where the new content should be inserted. Required for insert operation. If paragraphId is undefined, this will be ignored and the content will be added at the end of the document. Location is not required for replace or delete operation.",
    ),
  comment: z
    .string()
    .describe(
      "A short comment on why this change was made. This could be the small summary of the reasoning.",
    ),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

type DoParagraphOperationInput = z.infer<
  typeof doParagraphOperationInputSchema
>;

const documentUpdateOperationOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  dismissed: z
    .boolean()
    .optional()
    .describe("Whether the operation was dismissed."),
});

const doParagraphOperation = tool({
  name: "doParagraphOperation",
  description: `Perform operations on document paragraphs such as replacing, inserting or deleting a paragraph.`,
  inputSchema: doParagraphOperationInputSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

const getComments = tool({
  name: "getComments",
  description: "Get the list of comments in the document.",
  inputSchema: z.object({
    extraData: z
      .object({
        ruleId: z
          .string()
          .optional()
          .describe("The ID of the rule that triggered this tool call."),
      })
      .optional()
      .describe("Additional data for the tool call."),
  }),
  outputSchema: commentSchema.array(),
});

const webSearchInputSchema = z.object({
  query: z.string().min(1).max(100).describe("The search query"),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});
const webSearchOutputSchema = z.object({
  results: z.array(
    z.object({
      title: z.string(),
      url: z.string(),
      content: z.string(),
      score: z.number(),
    }),
  ),
  answer: z.string(),
});

const webSearch = tool({
  name: "webSearch",
  description: "Search the web for up-to-date information",
  inputSchema: webSearchInputSchema,
  outputSchema: webSearchOutputSchema,
});

const addCommentInputSchema = z.object({
  commentId: z
    .string()
    .optional()
    .describe(
      "The ID of the comment to which the reply will be added. If not provided, a new comment will be created. This is useful for adding replies to existing comments.",
    ),
  paragraphId: z
    .string()
    .optional()
    .describe("The ID of the paragraph to which the comment will be added."),
  content: z.string().describe("The content of the comment to be added."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const addComment = tool({
  name: "addComment",
  description: `Add a comment to a specific paragraph in the document.`,
  inputSchema: addCommentInputSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

type AddCommentInput = z.infer<typeof addCommentInputSchema>;

const acceptAllSuggestionsInputSchema = z.object({
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const acceptAllSuggestions = tool({
  name: "acceptAllSuggestions",
  description: `Accept all the tracked changes in the document.`,
  inputSchema: acceptAllSuggestionsInputSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

type AcceptAllSuggestionsInput = z.infer<
  typeof acceptAllSuggestionsInputSchema
>;

const updateHeaderFooterSchema = z.object({
  elementType: z
    .enum(["header", "footer"])
    .describe("The element type: header or footer"),
  operation: z
    .enum(["add", "update", "remove"])
    .describe("The operation to perform: add, update, or remove"),
  content: z
    .string()
    .optional()
    .describe(
      "The content for header/footer. Required for add operations. Optional for update operations (can be styling-only update).",
    ),
  alignment: z
    .enum(["left", "center", "right"])
    .optional()
    .describe(
      "The alignment for the header/footer content. If not specified, the default alignment will be used.",
    ),
  fontFamily: z
    .string()
    .optional()
    .describe(
      "The font family (e.g., 'Arial', 'Times New Roman', 'Garamond', etc.). If not specified, the default font will be used.",
    ),
  fontSize: z
    .union([z.number().min(6).max(72), z.literal(0)])
    .optional()
    .describe(
      "The font size in points (6-72). Use 0 or omit to use default font size",
    ),
  fontStyle: z
    .object({
      bold: z
        .boolean()
        .optional()
        .describe(
          "Make text bold. Do not add this unless it needs to be changed explicitly.",
        ),
      italic: z
        .boolean()
        .optional()
        .describe(
          "Make text italic. Do not add this unless it needs to be changed explicitly.",
        ),
      underline: z
        .boolean()
        .optional()
        .describe(
          "Add underline to text. Do not add this unless it needs to be changed explicitly.",
        ),
    })
    .optional()
    .describe(
      "Font style options. Do not add this unless it needs to be changed explicitly.",
    ),
  comment: z.string().describe("A short comment on why this change was made."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const updateHeaderFooter = tool({
  name: "updateHeaderFooter",
  description: `Add, update, or remove headers and footers in the document. Applies changes to all sections using primary headers and footers. For update operations, you can change styling without providing new content.`,
  inputSchema: updateHeaderFooterSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

type UpdateHeaderFooterInput = z.infer<typeof updateHeaderFooterSchema>;

const getHyperlinksInputSchema = z.object({
  paragraphId: z
    .string()
    .optional()
    .describe(
      "The ID of the paragraph. It can be undefined if you want to get all the hyperlinks in the document.",
    ),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const getHyperlinksOutputSchema = z.object({
  hyperlinks: z
    .object({
      text: z.string().describe("The display text of the hyperlink."),
      url: z.string().describe("The URL of the hyperlink."),
      paragraphId: z
        .string()
        .describe("The ID of the paragraph containing the hyperlink."),
    })
    .array()
    .optional()
    .describe("The list of hyperlinks found."),
  success: z.boolean(),
  message: z
    .string()
    .optional()
    .describe("Additional information about the operation."),
});

const getHyperlinks = tool({
  name: "getHyperlinks",
  description: `Get hyperlinks in the document or paragraph.`,
  inputSchema: getHyperlinksInputSchema,
  outputSchema: getHyperlinksOutputSchema,
});

const removeHyperlinkInputSchema = z.object({
  paragraphId: z.string().describe("The ID of the paragraph."),
  url: z.string().describe("The URL of the hyperlink to be removed."),
  comment: z.string().describe("A short comment on why this change was made."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const removeHyperlink = tool({
  name: "removeHyperlink",
  description: `Remove a hyperlink from a specific text in the document.`,
  inputSchema: removeHyperlinkInputSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

const addHyperlinkInputSchema = z.object({
  paragraphId: z.string().describe("The ID of the paragraph."),
  text: z.string().describe("The text to be hyperlinked."),
  url: z.string().describe("The URL to link to."),
  comment: z.string().describe("A short comment on why this change was made."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const addHyperlink = tool({
  name: "addHyperlink",
  description: `Add a hyperlink to specific text in the document.`,
  inputSchema: addHyperlinkInputSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

const addToTableInputSchema = z.object({
  type: z.enum(["row", "column"]).describe("Whether to add rows or columns."),
  location: z
    .enum(["Start", "End"])
    .optional()
    .describe(
      "Whether to add at the start or end of the table. Use this only for columns.",
    ),
  rowIndex: z
    .number()
    .optional()
    .describe("The index at which to add the rows. Index is 0-based."),
  numberOfItems: z
    .number()
    .optional()
    .describe("Number of rows or columns to add. Default is 1.")
    .default(1),
  paragraphIdBeforeTable: z
    .string()
    .optional()
    .describe(
      "The ID of the paragraph before the table. Either paragraphIdBeforeTable or paragraphIdAfterTable must be provided.",
    ),
  paragraphIdAfterTable: z
    .string()
    .optional()
    .describe(
      "The ID of the paragraph after the table. Either paragraphIdBeforeTable or paragraphIdAfterTable must be provided.",
    ),
  content: z
    .object({
      rows: z
        .array(z.array(z.string()))
        .optional()
        .describe(
          "Content for new rows. Array of row data, where each row is an array of cell content (strings). Only used when type is 'row'. Each cell content string must be valid HTML with inline styles. Always use formatting from <document-styles> tag to apply the same formatting as the reference body paragraph or table cell content. The HTML must not contain any INVALID html tags.",
        ),
      columns: z
        .array(z.string())
        .optional()
        .describe(
          "Content for new columns. Array of column data where each string represents the content for a cell in the new column(s). Only used when type is 'column'. Each cell content string must be valid HTML with inline styles. Always use formatting from <document-styles> tag to apply the same formatting as the reference body paragraph or table cell content. The HTML must not contain any INVALID html tags.",
        ),
    })
    .optional()
    .describe(
      "Content to populate the newly added rows or columns. When adding rows or columns, content should be provided to ensure proper formatting consistency with the document.",
    ),
  comment: z.string().describe("A short comment on why this change was made."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const addToTable = tool({
  name: "addToTable",
  description: `Add rows or columns at start or end of a table in the document`,
  inputSchema: addToTableInputSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

const getTableData = tool({
  name: "getTableData",
  description: `Get the HTML representation of a table in the document. Use this to understand the structure of the table.`,
  inputSchema: z.object({
    paragraphIdBeforeTable: z
      .string()
      .optional()
      .describe(
        "The ID of the paragraph before which the table is located. Either paragraphIdBeforeTable or paragraphIdAfterTable must be provided.",
      ),
    paragraphIdAfterTable: z
      .string()
      .optional()
      .describe(
        "The ID of the paragraph after which the table is located. Either paragraphIdBeforeTable or paragraphIdAfterTable must be provided.",
      ),
    extraData: z
      .object({
        ruleId: z
          .string()
          .optional()
          .describe("The ID of the rule that triggered this tool call."),
      })
      .optional()
      .describe("Additional data for the tool call."),
  }),
  outputSchema: z.object({
    data: z.object({
      values: z
        .array(z.array(z.string()))
        .describe(
          "Gets or sets the text values in the table, as a 2D Javascript array.",
        ),
      headerRowCount: z.number().describe("Gets the number of header rows."),
      horizontalAlignment: z
        .enum(["Mixed", "Unknown", "Left", "Centered", "Right", "Justified"])
        .optional()
        .describe(
          "Gets and sets the horizontal alignment of every cell in the table.",
        ),
      isUniform: z
        .boolean()
        .optional()
        .describe("Indicates whether all of the table rows are uniform."),
      nestingLevel: z
        .number()
        .optional()
        .describe("Gets the nesting level of the table."),
      rowCount: z.number().describe("Gets the number of rows in the table."),
      shadingColor: z
        .string()
        .optional()
        .describe("Gets and sets the shading color."),
      style: z
        .string()
        .optional()
        .describe(
          "Gets or sets the style name for the table. Use this property for custom styles and localized style names.",
        ),
      styleBandedColumns: z
        .boolean()
        .optional()
        .describe("Gets and sets whether the table has banded columns."),
      styleBandedRows: z
        .boolean()
        .optional()
        .describe("Gets and sets whether the table has banded rows."),
      styleBuiltIn: z
        .string()
        .optional()
        .describe("Gets or sets the built-in style name for the table."),
      styleFirstColumn: z
        .boolean()
        .optional()
        .describe(
          "Gets and sets whether the table has a first column with a special style.",
        ),
      styleLastColumn: z
        .boolean()
        .optional()
        .describe(
          "Gets and sets whether the table has a last column with a special style.",
        ),
      styleTotalRow: z
        .boolean()
        .optional()
        .describe(
          "Gets and sets whether the table has a total (last) row with a special style.",
        ),
      verticalAlignment: z
        .enum(["Mixed", "Top", "Center", "Bottom"])
        .optional()
        .describe(
          "Gets and sets the vertical alignment of every cell in the table.",
        ),
      width: z
        .number()
        .optional()
        .describe("Gets and sets the width of the table in points."),
    }),
    success: z.boolean(),
    message: z
      .string()
      .optional()
      .describe("Additional information about the operation."),
  }),
});

const getParagraphFormatting = tool({
  name: "getParagraphFormatting",
  description: `Get the formatting details of a specific paragraph in the document. This includes alignment, indentation, line spacing, and spacing before/after the paragraph.`,
  inputSchema: z.object({
    paragraphId: z
      .string()
      .describe("The ID of the paragraph whose formatting is to be retrieved."),
    extraData: z
      .object({
        ruleId: z
          .string()
          .optional()
          .describe("The ID of the rule that triggered this tool call."),
      })
      .optional()
      .describe("Additional data for the tool call."),
  }),
  outputSchema: z.object({
    paragraph: paragraphSchema.nullable(),
    success: z.boolean(),
    message: z
      .string()
      .optional()
      .describe("Additional information about the operation."),
  }),
});

const formatParagraph = tool({
  name: "formatParagraph",
  description: `Format a specific paragraph in the document. You can modify alignment, indentation, line spacing, and spacing before/after the paragraph.`,
  inputSchema: z.object({
    paragraphId: z
      .string()
      .describe("The ID of the paragraph to be formatted."),
    alignment: z
      .enum(["Mixed", "Unknown", "Left", "Centered", "Right", "Justified"])
      .optional()
      .describe("The alignment of the paragraph."),
    font: fontUpdateSchema
      .optional()
      .describe("The font properties to be applied to the paragraph."),
    style: z.string().optional().describe("The style to be applied."),
    comment: z
      .string()
      .describe("A short comment on why this change was made."),
    extraData: z
      .object({
        ruleId: z
          .string()
          .optional()
          .describe("The ID of the rule that triggered this tool call."),
      })
      .optional()
      .describe("Additional data for the tool call."),
  }),
  outputSchema: documentUpdateOperationOutputSchema,
});

const formatRange = tool({
  name: "formatRange",
  description: `Format specific text within a single paragraph. You can highlight, bold, italicize, or apply other font formatting to specific words or sentences within a paragraph.`,
  inputSchema: z.object({
    paragraphId: z
      .string()
      .describe("The ID of the paragraph containing the text to be formatted."),
    text: z
      .string()
      .describe("The specific text within the paragraph to be formatted."),
    font: fontUpdateSchema
      .optional()
      .describe(
        "The font properties to be applied to the specific text range.",
      ),
    matchCase: z
      .boolean()
      .optional()
      .describe(
        "Whether to match case when searching for the text (default: false).",
      ),
    matchWholeWord: z
      .boolean()
      .optional()
      .describe("Whether to match whole words only (default: false)."),
    comment: z
      .string()
      .describe("A short comment on why this change was made."),
    extraData: z
      .object({
        ruleId: z
          .string()
          .optional()
          .describe("The ID of the rule that triggered this tool call."),
      })
      .optional()
      .describe("Additional data for the tool call."),
  }),
  outputSchema: documentUpdateOperationOutputSchema,
});

const formatRangeAll = tool({
  name: "formatRangeAll",
  description: `Format specific text across the entire document efficiently. This is much faster than multiple formatRange calls when you need to format the same text in multiple paragraphs.`,
  inputSchema: z.object({
    text: z
      .string()
      .describe("The specific text to be formatted across the document."),
    font: fontUpdateSchema
      .optional()
      .describe(
        "The font properties to be applied to the specific text range.",
      ),
    matchCase: z
      .boolean()
      .optional()
      .describe(
        "Whether to match case when searching for the text (default: false).",
      ),
    matchWholeWord: z
      .boolean()
      .optional()
      .describe("Whether to match whole words only (default: false)."),
    comment: z
      .string()
      .describe("A short comment on why this change was made."),
    extraData: z
      .object({
        ruleId: z
          .string()
          .optional()
          .describe("The ID of the rule that triggered this tool call."),
      })
      .optional()
      .describe("Additional data for the tool call."),
  }),
  outputSchema: documentUpdateOperationOutputSchema,
});

const getParagrapghInputSchema = z.object({
  paragraphId: z.string().describe("The ID of the paragraph to be retrieved."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const getParagraphOutputSchema = z.object({
  paragraph: paragraphSchema.nullable(),
  success: z.boolean(),
  message: z
    .string()
    .optional()
    .describe("Additional information about the operation."),
});

const getParagraph = tool({
  name: "getParagraph",
  description: `Get the paragraph object from the document.`,
  inputSchema: getParagrapghInputSchema,
  outputSchema: getParagraphOutputSchema,
});

type GetParagraphInput = z.infer<typeof getParagrapghInputSchema>;
type GetParagraphOutput = z.infer<typeof getParagraphOutputSchema>;

const citeParagraphInputSchema = z.object({
  paragraphIds: z
    .array(z.string())
    .optional()
    .describe(
      "Array of paragraph IDs from the Word document being referenced in your response. These are the paragraphs you are reading from or analyzing.",
    ),
  pdfCitations: z
    .array(
      z.object({
        attachmentId: z
          .string()
          .describe("The ID of the PDF attachment being cited."),
        pageNumber: z
          .number()
          .min(1)
          .describe("The page number (1-indexed) where the content appears."),
        textSnippet: z
          .string()
          .optional()
          .describe(
            "Optional text snippet from the PDF to help locate and highlight the specific content.",
          ),
      }),
    )
    .optional()
    .describe(
      "Array of PDF attachment citations. Use this when referencing content from attached PDF files.",
    ),
  context: z
    .string()
    .optional()
    .describe(
      "Brief explanation of why these citations are relevant to your response (e.g., 'introduction section', 'statistics about revenue').",
    ),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const citeParagraphOutputSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
});

const citeParagraph = tool({
  name: "citeParagraph",
  description: `Cite specific paragraphs from the document that you are referencing in your response.
  Call this tool when you reference information from specific paragraphs to provide source attribution.
  You should call this BEFORE or WHILE generating your response to the user.
  You can call this multiple times as you reference different parts of the document.`,
  inputSchema: citeParagraphInputSchema,
  outputSchema: citeParagraphOutputSchema,
});

type CiteParagraphInput = z.infer<typeof citeParagraphInputSchema>;
type CiteParagraphOutput = z.infer<typeof citeParagraphOutputSchema>;

const convertParagraphsToListInputSchema = z.object({
  paragraphIds: z
    .string()
    .array()
    .describe("The ID of the paragraph to be added to the list."),
  numbering: listNumberingSchema,
  level: z
    .number()
    .describe("The level of the list to which paragraphs were added."),
  comment: z.string().describe("A short comment on why this change was made."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const convertParagraphsToListOutputSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  listId: z
    .number()
    .optional()
    .describe("The ID of the list to which paragraphs were added."),
});

const convertParagraphsToList = tool({
  name: "convertParagraphsToList",
  description: `Add an existing paragraph to an existing list.`,
  inputSchema: convertParagraphsToListInputSchema,
  outputSchema: convertParagraphsToListOutputSchema,
});

const convertListToParagraphsInputSchema = z.object({
  paragraphIds: z
    .string()
    .array()
    .describe(
      "The IDs of the list items to be converted to regular paragraphs.",
    ),
  comment: z.string().describe("A short comment on why this change was made."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const convertListToParagraphsOutputSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  convertedCount: z
    .number()
    .optional()
    .describe("The number of list items that were converted to paragraphs."),
});

const convertListToParagraphs = tool({
  name: "convertListToParagraphs",
  description: `Convert list items to regular paragraphs when its its curresponding level doesn't use any list for numbering. This removes list formatting and converts the items to normal paragraphs.`,
  inputSchema: convertListToParagraphsInputSchema,
  outputSchema: convertListToParagraphsOutputSchema,
});

const updateListNumberingInputSchema = z.object({
  paragraphIds: z
    .string()
    .array()
    .describe("The ID of the paragraph in the list to be updated."),
  numbering: listNumberingSchema,
  level: z.number().describe("The level to be updated."),
  comment: z.string().describe("A short comment on why this change was made."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const updateListNumbering = tool({
  name: "updateListNumbering",
  description: `Update the numbering format of an existing list.`,
  inputSchema: updateListNumberingInputSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

const reorderListInputSchema = z.object({
  paragraphIds: z
    .string()
    .array()
    .describe("The IDs of the paragraphs in the list to be reordered."),
  orderType: z
    .enum([
      "increasing",
      "decreasing",
      "alphabetical",
      "reverse-alphabetical",
      "custom",
    ])
    .describe(
      "The type of ordering applied: increasing (numeric ascending), decreasing (numeric descending), alphabetical (A-Z), reverse-alphabetical (Z-A), or custom (manual order specified).",
    ),
  sortedContent: z
    .record(z.string(), z.string())
    .describe(
      "A map of paragraphId to sorted text content. The LLM must provide the sorted content for each paragraph in the correct order. For numbered paragraphs (non-list items), the sorted text must include the updated numbering.",
    ),
  comment: z.string().describe("A short comment on why this change was made."),
  changeDiff: z
    .string()
    .describe(
      "HTML version of the diff showing what changed in the list. Changed items should be marked with <p data='changed'> tag. Should contain just the list item not paragraph Id",
    ),
  originalList: z
    .string()
    .describe(
      "HTML version of the original list. This should show the list items before reordering. Changed items should be marked with <p data='changed'> tag. Should contain just the list item not paragraph Id",
    ),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const reorderListOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  changeDiff: z
    .string()
    .optional()
    .describe(
      "HTML version of the diff showing what changed in the list. Changed items are marked with <p data='changed'> tag.",
    ),
  dismissed: z
    .boolean()
    .optional()
    .describe("Whether the operation was dismissed."),
});

const reorderList = tool({
  name: "reorderList",
  description: `Reorder list items or numbered paragraphs by replacing their text content with sorted versions.
The LLM must provide sortedContent mapping each paragraphId to its sorted text content.
For actual Word list items, the tool will replace the content while preserving list formatting.
For numbered paragraphs that are not actual list items, the sortedContent must include the updated numbering in the text.`,
  inputSchema: reorderListInputSchema,
  outputSchema: reorderListOutputSchema,
});

const findAndReplaceAllInputSchema = z.object({
  searchText: z.string().describe("The text to search for and replace"),
  replaceText: z.string().describe("The text to replace with"),
  matchCase: z
    .boolean()
    .optional()
    .describe("Whether to match case (default: false for case-insensitive)"),
  matchWholeWord: z
    .boolean()
    .optional()
    .describe("Whether to match whole words only (default: false)"),
  matchWildcards: z
    .boolean()
    .optional()
    .describe("Whether to match wildcards (default: false)"),
  comment: z.string().describe("A short comment on why this change was made."),
});

const findAndReplaceAllOutputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  replacementsCount: z.number().describe("Number of replacements made"),
  dismissed: z
    .boolean()
    .optional()
    .describe("Whether the operation was dismissed."),
});

const findAndReplaceAll = tool({
  name: "findAndReplaceAll",
  description: `Find and replace all occurrences of text in the document with proper case sensitivity support.`,
  inputSchema: findAndReplaceAllInputSchema,
  outputSchema: findAndReplaceAllOutputSchema,
});

type FindAndReplaceAllInput = z.infer<typeof findAndReplaceAllInputSchema>;

const removeTableRowInputSchema = z.object({
  paragraphId: z
    .string()
    .describe(
      "The ID of a paragraph within the table row that needs to be removed. The entire row containing this paragraph will be removed.",
    ),
  comment: z.string().describe("A short comment on why this change was made."),
  extraData: z
    .object({
      ruleId: z
        .string()
        .optional()
        .describe("The ID of the rule that triggered this tool call."),
    })
    .optional()
    .describe("Additional data for the tool call."),
});

const removeTableRow = tool({
  name: "removeTableRow",
  description: `Remove a table row containing the specified paragraph. This tool finds the parent row of the given paragraph and removes the entire row from the table.`,
  inputSchema: removeTableRowInputSchema,
  outputSchema: documentUpdateOperationOutputSchema,
});

export const updateActionTools = {
  doParagraphOperation,
  addComment,
  acceptAllSuggestions,
  updateHeaderFooter,
  removeHyperlink,
  addHyperlink,
  addToTable,
  removeTableRow,
  formatParagraph,
  formatRange,
  formatRangeAll,
  convertParagraphsToList,
  convertListToParagraphs,
  updateListNumbering,
  reorderList,
  findAndReplaceAll,
};

const clientTools = {
  ...updateActionTools,
  getHyperlinks,
  getTableData,
  getParagraphFormatting,
  citeParagraph, // Not a client tool but needed for typing
};

type ClientTools = InferUITools<typeof clientTools>;

export {
  getParagraph,
  getComments,
  getParagraphFormatting,
  addComment,
  acceptAllSuggestions,
  updateHeaderFooter,
  doParagraphOperation,
  formatRange,
  formatRangeAll,
  clientTools,
  webSearch,
  citeParagraph,
  convertParagraphsToList,
  convertListToParagraphs,
  updateListNumbering,
  reorderList,
  findAndReplaceAll,
};

export type {
  AddCommentInput,
  DoParagraphOperationInput,
  AcceptAllSuggestionsInput,
  UpdateHeaderFooterInput,
  GetParagraphInput,
  GetParagraphOutput,
  CiteParagraphInput,
  CiteParagraphOutput,
  FindAndReplaceAllInput,
  ClientTools,
};
