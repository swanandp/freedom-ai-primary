import { unwrapOrThrow, run, fromOffice } from "../helper";
import { OfficeError, OfficeErrorCode } from "@frontend/lib/error";
import { recordMetrics } from "@frontend/lib/metrics";
import { DocumentElement } from "@shared/tools/schema";
import { ILoadedParagraph } from "./types";
import {
  loadParagraphs,
  loadParagraphsWithTrackedChanges,
  getParagraphFromLoadedObject,
} from "./paragraph";
import { loadParagraphsWithTables, getTableFromParagraphs } from "./table";
import { getComments } from "./comments";

const readTrackedChanges = (
  context: Word.RequestContext,
  trackedCollection: Word.TrackedChangeCollection,
) => {
  return fromOffice(
    context,
    () => {
      trackedCollection.load("items");
      return trackedCollection;
    },
    OfficeError.of(
      OfficeErrorCode.FAILED_TO_LOAD_TRACKED_CHANGES,
      "Failed to load tracked changes",
    ),
  );
};

function getParagraphIdsWithTrackedChanges(
  context: Word.RequestContext,
  trackedChanges: Word.TrackedChangeCollection,
) {
  return fromOffice(
    context,
    () =>
      trackedChanges.items.map((change) =>
        change.getRange("Whole").load("paragraphs/uniqueLocalId"),
      ),
    OfficeError.of(
      OfficeErrorCode.FAILED_TO_LOAD_TRACKED_CHANGES,
      "Failed to load tracked changes",
    ),
  ).map((ranges) =>
    ranges.flatMap((range) => {
      const paragraphIds = range.paragraphs.items.map(
        (para) => para.uniqueLocalId,
      );
      range.untrack();
      return paragraphIds;
    }),
  );
}

const getDocumentFromContext = async (context: Word.RequestContext) => {
  /**
   * Read the tracked changes
   * @todo add error handling
   */
  // const trackedChanges = (
  //   await readTrackedChanges(context, context.document.body.getTrackedChanges())
  // )
  //   .orTee((error) => {
  //     console.log("Failed to read tracked changes", error);
  //     recordMetrics({
  //       name: "word.document.partial_extraction_error",
  //       metricType: "counter",
  //       value: 1,
  //       attributes: {
  //         errorType: "tracked_changes_extraction",
  //         errorCode: error.code,
  //       },
  //     });
  //   })
  //   .unwrapOr(null);

  const trackedChanges = null;

  /**
   * Load the paragraph properties
   */
  context.document.body.paragraphs.load(
    [
      "alignment",
      "font/bold",
      "font/name",
      "font/size",
      "font/strikeThrough",
      "font/underline",
      "isListItem",
      "listItemOrNullObject/level",
      "listItemOrNullObject/listString",
      "style",
      "text",
      "uniqueLocalId",
    ].join(","),
  );
  await context.sync();

  // Get paragraph IDs with tracked changes
  const paragraphIdsWithTrackedChanges =
    trackedChanges == null
      ? []
      : ((await unwrapOrThrow(
          getParagraphIdsWithTrackedChanges(context, trackedChanges),
        )) as string[]);
  await context.sync();

  // Get comments from the document
  const comments = (await getComments())
    .orTee((error) => {
      console.log("Failed to get comments", error);
      recordMetrics({
        name: "word.document.partial_extraction_error",
        metricType: "counter",
        value: 1,
        attributes: {
          errorType: "comments_extraction",
          errorCode: error.code,
        },
      });
    })
    .unwrapOr([]);

  const loadedParagraphs = loadParagraphs(context);

  // Load fields on all paragraphs to enable TOC detection
  const rangesWithFields: Array<{
    range: Word.Range;
    paragraph: ILoadedParagraph;
  }> = [];
  for (const loadedParagraph of loadedParagraphs) {
    const range = loadedParagraph.paragraph.getRange();
    range.load("fields/items/code");
    rangesWithFields.push({ range, paragraph: loadedParagraph });
  }
  await context.sync();

  // Check for TOC fields right after sync, while fields are still loaded
  const paragraphsWithTOC = rangesWithFields.map(({ range, paragraph }) => {
    let isTableOfContents = false;
    try {
      const fields = range.fields;
      if (fields && fields.items && fields.items.length > 0) {
        // TOC fields have codes starting with "TOC" or contain "TOC"
        isTableOfContents = fields.items.some((field) => {
          const code = field.code;
          return (
            code &&
            (code.toUpperCase().includes("TOC") ||
              code.toUpperCase().startsWith("TOC "))
          );
        });
      }
    } catch (error) {
      isTableOfContents = false;
    }

    return {
      ...paragraph,
      isTableOfContents,
    };
  });

  const paragraphs = loadParagraphsWithTrackedChanges(
    paragraphsWithTOC,
    paragraphIdsWithTrackedChanges,
  );
  await context.sync();

  const pargraphsWithTables = (
    await loadParagraphsWithTables(context, paragraphs)
  )
    .orTee(() => {
      /**
       * @todo handle error properly
       */
    })
    .unwrapOr(paragraphs);

  let tableParagraphs: (ILoadedParagraph & {
    paragraphCellCoordinates?: { rowIndex: number; cellIndex: number };
  })[] = [];
  const elements: DocumentElement[] = [];
  for (let i = 0; i < pargraphsWithTables.length; i++) {
    const currentParagraph = pargraphsWithTables[i];
    const nextParagraph =
      i + 1 < pargraphsWithTables.length ? pargraphsWithTables[i + 1] : null;

    if (currentParagraph.paragraphCellCoordinates) {
      tableParagraphs.push(currentParagraph);
      if (nextParagraph == null || !nextParagraph.paragraphCellCoordinates) {
        elements.push(getTableFromParagraphs(tableParagraphs));
        tableParagraphs = [];
      }
    } else {
      tableParagraphs = [];
      elements.push(getParagraphFromLoadedObject(currentParagraph));
    }
  }

  return {
    comments,
    paragraphs: elements,
  };
};

export const _acceptAllSuggestions = async (context: Word.RequestContext) => {
  const trackedChanges = (
    await readTrackedChanges(context, context.document.body.getTrackedChanges())
  )
    .orTee((error) => {
      recordMetrics({
        name: "word.document.partial_extraction_error",
        metricType: "counter",
        value: 1,
        attributes: {
          errorType: "tracked_changes_extraction",
          errorCode: error.code,
        },
      });
    })
    .unwrapOr(null);

  trackedChanges?.items.forEach((change) => change.accept());
  await context.sync();
};

export const getDocument = async () => {
  return await run(async (context) => getDocumentFromContext(context));
};
