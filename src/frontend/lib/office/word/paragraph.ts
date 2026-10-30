import { fromOffice, reverse } from "../helper";
import { OfficeError, OfficeErrorCode } from "@frontend/lib/error";
import { recordMetrics } from "@frontend/lib/metrics";
import { Paragraph } from "@shared/tools/schema";
import { DoParagraphOperationInput } from "@shared/tools/tools";
import { ChangeMode } from "../modes";
import { ILoadedParagraph, ITEM_TYPE } from "./types";
import { getDiffs } from "./diff";
import { clearParagraphAndApplyStyle } from "./html";
import { replaceEmptyCellInTable } from "./table";

function _getParagraphByUniqueLocalId(
  context: Word.RequestContext,
  uniqueLocalId: string,
) {
  return fromOffice(
    context,
    () => context.document.getParagraphByUniqueLocalId(uniqueLocalId),
    OfficeError.of(
      OfficeErrorCode.FAILED_TO_GET_PARAGRAPH_BY_ID,
      `Failed to get paragraph with uniqueLocalId: ${uniqueLocalId}`,
    ),
  );
}

export function getParagraphByUniqueLocalId(
  context: Word.RequestContext,
  uniqueLocalId: string,
) {
  return _getParagraphByUniqueLocalId(context, uniqueLocalId.toUpperCase())
    .andThen(() =>
      _getParagraphByUniqueLocalId(context, uniqueLocalId.toLowerCase()),
    )
    .mapErr(() => {
      /**
       * @todo handle error properly
       */
    });
}

export function loadParagraph(paragraph: Word.Paragraph) {
  const styleName = paragraph.style;
  const font = paragraph.font;
  const alignment = paragraph.alignment;
  const baseText = paragraph.text;

  return {
    item_type: "LOADED_PARAGRAPH", // A custom type identifier.
    baseText: baseText,
    paragraph: paragraph, // The original Office.js paragraph object.
    styleName: styleName,
    font: font,
    alignment: alignment,
  };
}

export function loadParagraphs(context: Word.RequestContext) {
  return context.document.body.paragraphs.items.map(loadParagraph);
}

export function loadParagraphsWithTrackedChanges(
  loadedParagraphs: ILoadedParagraph[],
  paragraphIdsWithTrackedChanges: string[] | undefined,
) {
  return loadedParagraphs.map((loadedParagraph) => {
    if (
      paragraphIdsWithTrackedChanges?.includes(
        loadedParagraph.paragraph.uniqueLocalId,
      ) &&
      loadedParagraph.paragraph.uniqueLocalId != null
    ) {
      const originalText =
        loadedParagraph.paragraph.getReviewedText("Original");
      const reviewedText = loadedParagraph.paragraph.getReviewedText("Current");
      return {
        ...loadedParagraph,
        originalText: originalText,
        reviewedText: reviewedText,
      };
    }
    return loadedParagraph;
  });
}

export const getParagraphFromLoadedObject = (
  loadedParagraph: ILoadedParagraph,
): Paragraph => {
  let id = loadedParagraph.paragraph.uniqueLocalId;
  if (id === null) {
    // generate uuid
  }
  let diffs = getDiffs(loadedParagraph.baseText, loadedParagraph.baseText);
  if (loadedParagraph.originalText && loadedParagraph.reviewedText) {
    diffs = getDiffs(
      loadedParagraph.originalText?.value || "",
      loadedParagraph.reviewedText?.value || "",
    );
  }

  // Use the isTableOfContents flag that was already detected in getDocumentFromContext
  // (fields are checked there right after loading to avoid PropertyNotLoaded errors)
  const isTableOfContents = loadedParagraph.isTableOfContents || false;

  return {
    item_type: ITEM_TYPE.PARAGRAPH,
    id,
    diffs,
    font: loadedParagraph.paragraph.font.toJSON(),
    style: {
      textAlign: loadedParagraph.alignment,
    },
    metadata: {
      ccpParastyle: loadedParagraph.styleName,
    },
    ...(loadedParagraph.paragraph.isListItem
      ? {
          marker: loadedParagraph.paragraph.listItemOrNullObject.listString,
          level: loadedParagraph.paragraph.listItemOrNullObject.level,
        }
      : {}),
    ...(isTableOfContents ? { isTableOfContents: true } : {}),
  };
};

export const _replaceParagraph = async (
  context: Word.RequestContext,
  input: DoParagraphOperationInput,
) => {
  return fromOffice(context, async () => {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      input.paragraphId as string,
    ).unwrapOr(null);
    if (paragraph == null) {
      recordMetrics({
        name: "word.replace_paragraph.paragraph_not_found",
        metricType: "counter",
        value: 1,
        attributes: {
          paragraphId: input.paragraphId,
        },
      });

      return {
        success: false,
        message: `Paragraph doesn not exists or was changed.`,
      };
    }

    const contentRange = paragraph.getRange("Content");
    contentRange.load("text");
    await context.sync();

    const currentText = contentRange.text;
    let newContent = input.newContent as string;
    // Sanitize control characters from LLM response
    // Replace control characters with spaces to preserve text structure
    newContent = newContent.replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,
      " ",
    );

    // Use search-based approach for better performance and reliability
    return await performSearchBasedReplacement(
      contentRange,
      currentText,
      newContent,
      context,
    );
  });
};

/**
 * Search-based replacement approach inspired by the optimized JavaScript implementation
 * This is much faster and more reliable than position-based approaches
 */
async function performSearchBasedReplacement(
  contentRange: Word.Range,
  currentText: string,
  newContent: string,
  context: Word.RequestContext,
) {
  const diffs = getDiffs(currentText, newContent);
  let workingRange = contentRange;

  for (let i = 0; i < diffs.length; i++) {
    const currentDiff = diffs[i];
    const nextDiff = i + 1 < diffs.length ? diffs[i + 1] : undefined;

    if (!currentDiff) break;

    // Skip unchanged replacements (same content, just formatting)
    if (
      currentDiff.removed &&
      nextDiff?.added &&
      cleanText(currentDiff.value) === cleanText(nextDiff.value)
    ) {
      i++; // Skip the next diff since we processed it
      continue;
    }

    // Handle non-added diffs (REMOVED or EQUAL)
    if (!currentDiff.added) {
      // Process in chunks to avoid Office.js limitations (max 254 chars)
      for (const chunk of splitIntoChunks(currentDiff.value, 250)) {
        if (!nextDiff && !currentDiff.removed) {
          // No more diffs and this is equal - we're done
          break;
        }

        if (chunk === "") continue;

        // Only clean Unicode for search operations, not for the actual text content
        // This prevents adding extra spaces to the final text
        const cleanChunk = cleanForSearch(chunk);
        if (cleanChunk === "" || cleanChunk.length === 0) continue;

        try {
          // Search for the text in the working range
          const foundRange = workingRange
            .search(cleanChunk, {
              matchCase: true,
              matchWholeWord: false,
            })
            .getFirst();

          // Delete if this is a REMOVED diff
          if (currentDiff.removed) {
            foundRange.delete();
          }

          // Update working range to be after the found range
          workingRange = foundRange
            .getRange("End")
            .expandTo(workingRange.getRange("After"));
        } catch (error) {
          // Fallback: If this is the last diff and it's removed, delete remaining range
          if (!nextDiff && currentDiff.removed) {
            workingRange.delete();
            break;
          }

          // Improved fallback: Try to find the start of the next diff
          const nextNonAddedDiff = diffs
            .slice(i + 1)
            .find((d) => d.removed || (!d.removed && !d.added));

          if (nextNonAddedDiff) {
            try {
              const nextDiffText = cleanForSearch(
                nextNonAddedDiff.value,
              ).substring(0, Math.min(50, nextNonAddedDiff.value.length));

              if (nextDiffText.length > 0) {
                const nextFoundRange = workingRange
                  .search(nextDiffText, {
                    matchCase: true,
                    matchWholeWord: false,
                  })
                  .getFirst()
                  .getRange();

                if (currentDiff.removed) {
                  // Delete from current position to start of next diff
                  workingRange
                    .getRange("Start")
                    .expandTo(nextFoundRange.getRange("Start"))
                    .delete();
                }

                workingRange = nextFoundRange
                  .getRange("End")
                  .expandTo(workingRange.getRange("After"));
              }
            } catch (fallbackError) {
              console.warn("Fallback search also failed", fallbackError);
            }
          }
        }
      }
    } else {
      // Handle ADDED diffs
      if (currentDiff.value.length === 0) continue;

      workingRange.insertText(currentDiff.value, Word.InsertLocation.start);
    }
  }

  await context.sync();

  return {
    success: true,
    message: `Paragraph replaced successfully with search-based approach.`,
  };
}

/**
 * Clean text for comparison (normalize Unicode, whitespace, etc.)
 */
function cleanText(text: string): string {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim();
}

/**
 * Clean text for search operations by removing control characters
 * This prevents search failures while preserving the original text content
 */
function cleanForSearch(text: string): string {
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

/**
 * Split text into chunks to avoid Office.js limitations
 */
function* splitIntoChunks(text: string, chunkSize: number): Generator<string> {
  for (let i = 0; i < text.length; i += chunkSize) {
    yield text.substring(i, i + chunkSize);
  }
}

export const isParagraphFromTable = (
  context: Word.RequestContext,
  paragraph: Word.Paragraph | null,
) => {
  return fromOffice(context, async () => {
    paragraph?.load("tableNestingLevel,parentTableCell");
    await context.sync();
    return paragraph;
  })
    .map(async (paragraphPromise) => {
      const paragraph = await paragraphPromise;
      return Boolean(
        paragraph &&
          paragraph.tableNestingLevel != null &&
          paragraph.tableNestingLevel > 0,
      );
    })
    .unwrapOr(false);
};

export const isInsertingContinuingPreviousList = (
  context: Word.RequestContext,
  paragraphId: string,
) => {
  return fromOffice(context, async () => {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      paragraphId,
    ).unwrapOr(null);

    paragraph?.load(["isListItem", "listItem", "style"]);
    await context.sync();
    return paragraph;
  }).map(async (paragraphPromise) => {
    const paragraph = await paragraphPromise;
    return paragraph?.isListItem && paragraph.listItem != null;
  });
};

const insertParagraphsToRange = async (
  context: Word.RequestContext,
  paragraphs: NodeListOf<HTMLParagraphElement>,
  range: Word.Range,
  location?: DoParagraphOperationInput["location"],
) => {
  let temp = range.insertParagraph("", location || "After");
  const paragraphsArr = location === "After" ? reverse(paragraphs) : paragraphs;
  for (const paragraph of paragraphsArr) {
    /**
     * @description This was added to fix paragraph style getting copied from previous paragraph
     */
    await clearParagraphAndApplyStyle(context, temp, paragraph.outerHTML);
    // Remove backslashes from str2 if present (e.g., from JSON serialization)
    const addedRange = temp.insertHtml(
      paragraph.outerHTML + "<br></br>",
      "Replace",
    );
    temp = addedRange.paragraphs.getLast();
    const addedParagraph = addedRange.paragraphs.getFirst();
    if (
      paragraph.dataset["level"] === "string" &&
      typeof paragraph.dataset["marker"] === "string"
    ) {
      addedParagraph.load("listItem,list");
      await context.sync();
      if (addedParagraph.listItem) {
        const level = parseInt(paragraph.dataset["level"] as string, 10);
        addedParagraph.listItem.set({
          level,
        });

        if (addedParagraph.list && paragraph.dataset["marker"] === "") {
          addedParagraph.list.setLevelNumbering(
            level,
            Word.ListNumbering.none,
            [""],
          );
        }
      }
    }
  }
  temp.delete();
};

const insertCommentBetweenIds = (
  context: Word.RequestContext,
  comment: string,
  paragraphId: string,
  nextParagraphId: string,
) => {
  return getParagraphByUniqueLocalId(context, paragraphId).andThen(
    (paragraph) => {
      return getParagraphByUniqueLocalId(context, nextParagraphId).map(
        (nextParagraph) => {
          const range = paragraph
            .getRange("After")
            .expandTo(nextParagraph.getRange("Start"));
          range.insertComment(comment);
          return context.sync();
        },
      );
    },
  );
};

export const applyCommentsIfNeeded = async (
  context: Word.RequestContext,
  mode: ChangeMode,
  input: { paragraphId: string; comment: string },
  range: Word.Range,
  nextParagraph?: string,
) => {
  if (
    !(
      mode === ChangeMode.NO_TRACKING_AND_COMMENT ||
      mode === ChangeMode.TRACK_AND_COMMENT
    )
  ) {
    return;
  }
  if (Boolean(nextParagraph) && Boolean(input.paragraphId)) {
    await insertCommentBetweenIds(
      context,
      input.comment,
      input.paragraphId as string,
      nextParagraph as string,
    );
  } else {
    range.getRange("After").insertComment(input.comment);
  }
  await context.sync();
};

export const insertIntoRange = async (
  context: Word.RequestContext,
  mode: ChangeMode,
  input: DoParagraphOperationInput,
  paragraphs: NodeListOf<HTMLParagraphElement>,
) => {
  const paragraphId = input.paragraphId as string;
  const paragraph = await getParagraphByUniqueLocalId(
    context,
    paragraphId,
  ).unwrapOr(null);
  if (paragraph == null) {
    recordMetrics({
      name: "word.insert_paragraph.paragraph_not_found",
      metricType: "counter",
      value: 1,
      attributes: {
        paragraphId: input.paragraphId,
      },
    });
    return {
      success: false,
      message: `Paragraph doesn not exists or was changed.`,
    };
  }
  const range = paragraph?.getRange("Whole");
  await insertParagraphsToRange(context, paragraphs, range, input.location);
  await context.sync();
  await applyCommentsIfNeeded(context, mode, input, range, paragraphs[0]?.id);
  return {
    success: true,
    message: `Paragraphs inserted successfully.`,
  };
};

export const insertIntoPreviousList = async (
  context: Word.RequestContext,
  mode: ChangeMode,
  paragraphs: NodeListOf<HTMLParagraphElement>,
  input: DoParagraphOperationInput,
) => {
  const paragraph = await getParagraphByUniqueLocalId(
    context,
    input.paragraphId as string,
  ).unwrapOr(null);
  const location = input.location || "After";
  const paragraphsArr = location === "After" ? reverse(paragraphs) : paragraphs;
  for (const htmlParagraph of paragraphsArr) {
    const newParagraph = paragraph?.insertParagraph("", location);
    if (!newParagraph) {
      continue;
    }
    await clearParagraphAndApplyStyle(
      context,
      newParagraph,
      htmlParagraph.outerHTML,
    );
    if (htmlParagraph.dataset["level"] && htmlParagraph.dataset["marker"]) {
      newParagraph.load("listItem,list");
      await context.sync();
      if (newParagraph.listItem) {
        const level = parseInt(htmlParagraph.dataset["level"] as string, 10);
        newParagraph.listItem.set({
          level,
        });

        if (newParagraph.list && htmlParagraph.dataset["marker"] === "") {
          newParagraph.list.setLevelNumbering(level, Word.ListNumbering.none, [
            "",
          ]);
        }
      }
    }
    newParagraph.insertHtml(htmlParagraph.outerHTML, "Replace").select();
  }
  const range = paragraph?.getRange("Whole");
  if (!range) {
    return;
  }
  await context.sync();
  await applyCommentsIfNeeded(context, mode, input, range);
};

export const insertIntoTable = async (
  context: Word.RequestContext,
  mode: ChangeMode,
  paragraphs: NodeListOf<HTMLParagraphElement>,
  input: DoParagraphOperationInput,
  nextParagraphId?: string,
) => {
  const paragraphId = input.paragraphId as string;
  const paragraph = await getParagraphByUniqueLocalId(
    context,
    paragraphId,
  ).unwrapOr(null);

  if (paragraph == null) {
    return;
  }

  paragraph.load("text,parentTableCell,uniqueLocalId");
  await context.sync();

  if (paragraph.text === "") {
    await replaceEmptyCellInTable(context, paragraph, paragraphs);
    return;
  }

  const body = paragraph.parentTableCell.body;
  body.paragraphs.load("items/uniqueLocalId");

  await context.sync();

  // Check if paragraph is the last one in the body
  const bodyParagraphs = body.paragraphs.items;
  const ids = bodyParagraphs.map((item) => item.uniqueLocalId);

  const isLastParagraph =
    ids.length > 0 && ids[ids.length - 1] === input.paragraphId;

  // Use body.getRange("End") only if paragraph is last, otherwise use paragraph.getRange("End")
  const insertionRange = isLastParagraph
    ? body.getRange("End")
    : paragraph.getRange("End");

  await insertParagraphsToRange(
    context,
    paragraphs,
    insertionRange,
    input.location,
  );

  await context.sync();

  await applyCommentsIfNeeded(
    context,
    mode,
    input,
    insertionRange,
    nextParagraphId,
  );
};
