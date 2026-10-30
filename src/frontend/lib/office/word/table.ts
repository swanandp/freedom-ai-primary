import { fromOffice, run } from "../helper";
import { OfficeError, OfficeErrorCode } from "@frontend/lib/error";
import { Paragraph } from "@shared/tools/schema";
import { ILoadedParagraph } from "./types";
import {
  applyCommentsIfNeeded,
  getParagraphByUniqueLocalId,
  getParagraphFromLoadedObject,
} from "./paragraph";
import { ChangeMode, makeDocumentChange } from "../modes";
import { ClientTools } from "@/shared/tools/tools";

export const readTablesWithParagraphIds = (
  context: Word.RequestContext,
  tables: Word.TableCollection,
) => {
  return fromOffice(
    context,
    () => {
      tables.load("rows/cells/body/paragraphs/uniqueLocalId");
      return tables;
    },
    OfficeError.of(
      OfficeErrorCode.FAILED_TO_LOAD_TABLE_PARAGRAPH_IDS,
      "Failed to load table paragraph ids",
    ),
  );
};

function createExpandingArray<T>(factory: () => T): T[] {
  const initialArray: T[] = [];
  const proxy = new Proxy(initialArray, {
    get(target, prop, receiver) {
      if (typeof prop === "string") {
        const index = parseInt(prop, 10);
        if (!isNaN(index)) {
          if (index >= target.length) {
            for (let i = target.length; i <= index; i++) {
              target[i] = factory();
            }
          }
          return target[index];
        }
      }
      return Reflect.get(target, prop, receiver);
    },
  });
  return proxy;
}

function createEmptyTable() {
  const cellFactory = () => ({
    paragraphs: [] as Paragraph[],
  });
  return {
    item_type: "TABLE" as const,
    rows: createExpandingArray(() => ({
      cells: createExpandingArray(cellFactory),
    })),
  };
}

function getTableFromParagraphs(
  paragraphs: (ILoadedParagraph & {
    paragraphCellCoordinates?: { rowIndex: number; cellIndex: number };
  })[],
) {
  const table = createEmptyTable();
  for (const p of paragraphs) {
    const coords = p.paragraphCellCoordinates;
    if (coords === undefined) continue;

    const { rowIndex, cellIndex } = coords;

    const row = table.rows[rowIndex];
    const cell = row.cells[cellIndex];
    cell.paragraphs.push(getParagraphFromLoadedObject(p));
  }
  table.rows = table.rows.filter((row) => row.cells.length > 0);
  return table;
}

export const loadParagraphsWithTables = (
  context: Word.RequestContext,
  paragraphs: ILoadedParagraph[],
) => {
  return readTablesWithParagraphIds(context, context.document.body.tables).map(
    (tableCollection) => {
      const paragraphToCellMap = new Map<
        string,
        { tableIndex: number; rowIndex: number; cellIndex: number }
      >();

      tableCollection.items.forEach((table, tableIndex) => {
        table.rows.items.forEach((row, rowIndex) => {
          row.cells.items.forEach((cell, cellIndex) => {
            const paragraphItems = cell.body.paragraphs.items;
            for (const { uniqueLocalId } of paragraphItems) {
              if (uniqueLocalId != null) {
                paragraphToCellMap.set(uniqueLocalId, {
                  tableIndex,
                  rowIndex,
                  cellIndex,
                });
              }
            }
          });
        });
      });

      const processedParagraphs: (ILoadedParagraph & {
        paragraphCellCoordinates?: { rowIndex: number; cellIndex: number };
        tidx?: number;
      })[] = [];

      for (const paragraph of paragraphs) {
        const cellCoordinates = paragraphToCellMap.get(
          paragraph.paragraph.uniqueLocalId,
        );
        if (cellCoordinates) {
          processedParagraphs.push({
            ...paragraph,
            paragraphCellCoordinates: {
              rowIndex: cellCoordinates.rowIndex,
              cellIndex: cellCoordinates.cellIndex,
            },
            tidx: cellCoordinates.tableIndex,
          });
        } else {
          processedParagraphs.push(paragraph);
        }
      }

      let i = 0;
      while (i < processedParagraphs.length) {
        const currentItem = processedParagraphs[i];
        if (currentItem?.paragraphCellCoordinates) {
          i++;
          continue;
        }

        const startIndex = i;
        while (
          i < processedParagraphs.length &&
          !processedParagraphs[i]?.paragraphCellCoordinates
        ) {
          i++;
        }
        const endIndex = i - 1;

        const prevItem =
          startIndex - 1 >= 0 ? processedParagraphs[startIndex - 1] : undefined;
        const nextItem =
          i < processedParagraphs.length ? processedParagraphs[i] : undefined;

        const prevCell = prevItem?.paragraphCellCoordinates
          ? {
              ...prevItem.paragraphCellCoordinates,
              tableIndex: prevItem.tidx,
            }
          : undefined;

        const nextCell = nextItem?.paragraphCellCoordinates
          ? {
              ...nextItem.paragraphCellCoordinates,
              tableIndex: nextItem.tidx,
            }
          : undefined;

        if (
          prevCell &&
          nextCell &&
          prevCell.tableIndex != null &&
          nextCell.tableIndex != null &&
          prevCell.tableIndex === nextCell.tableIndex
        ) {
          for (let j = startIndex; j <= endIndex; j++) {
            const item = processedParagraphs[j];
            if (item == null) {
              console.warn("item is null, skipping");
              continue;
            }
            processedParagraphs[j] = {
              ...item,
              paragraphCellCoordinates: {
                rowIndex: prevCell.rowIndex,
                cellIndex: prevCell.cellIndex,
              },
              tidx: prevCell.tableIndex,
            };
          }
        }
        i = endIndex + 1;
      }

      return processedParagraphs.map(({ tidx, ...rest }) => rest);
    },
  );
};

const findTable = (
  context: Word.RequestContext,
  {
    paragraphIdBeforeTable,
    paragraphIdAfterTable,
  }: {
    paragraphIdBeforeTable?: string;
    paragraphIdAfterTable?: string;
  },
) => {
  return fromOffice(
    context,
    async () => {
      const tables = context.document.body.tables;
      tables.load("items");
      await context.sync();

      for (const table of tables.items) {
        const paragraphBefore = table.getParagraphBeforeOrNullObject();
        const paragraphAfter = table.getParagraphAfterOrNullObject();

        paragraphBefore.load("uniqueLocalId");
        paragraphAfter.load("uniqueLocalId");

        await context.sync();

        if (
          paragraphIdBeforeTable &&
          !paragraphBefore.isNullObject &&
          paragraphBefore.uniqueLocalId === paragraphIdBeforeTable
        ) {
          return table;
        }

        if (
          paragraphIdAfterTable &&
          !paragraphAfter.isNullObject &&
          paragraphAfter.uniqueLocalId === paragraphIdAfterTable
        ) {
          return table;
        }
      }
    },
    OfficeError.of(
      OfficeErrorCode.FAILED_TO_FIND_TABLE,
      "Failed to find table",
    ),
  );
};

const _addToTable = async (
  {
    type,
    location,
    rowIndex,
    numberOfItems = 1,
    paragraphIdAfterTable,
    paragraphIdBeforeTable,
    comment,
    content,
  }: ClientTools["addToTable"]["input"],
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    const table = await findTable(context, {
      paragraphIdAfterTable,
      paragraphIdBeforeTable,
    })
      .orTee((error) => {
        console.error("Error finding table:", error);
      })
      .unwrapOr(undefined);

    if (!table) {
      return {
        success: false,
        message: "Table not found",
      };
    }

    if (type === "row") {
      table.rows.load("items");
      await context.sync();

      const isFirst = rowIndex === 0;
      const isLast = rowIndex === table.rows.items.length; // Allow inserting after the last row. For example, if needs to be added at 10th place and there are 9 rows.

      let addedRows: Word.TableRowCollection;

      if (isFirst) {
        addedRows = table.rows.items[0].insertRows("Before", numberOfItems); // Insert at the start
      } else if (isLast) {
        addedRows = table.rows.items[table.rows.items.length - 1].insertRows(
          "After",
          numberOfItems,
        ); // Insert at the end
      } else {
        addedRows = table.rows.items[rowIndex ?? 0].insertRows(
          "Before",
          numberOfItems,
        ); // Insert before the specified row
      }

      // Load the added rows and their cells
      addedRows?.load("items/cells");
      await context.sync();

      // If content is provided, iterate over the added rows and insert content
      if (content?.rows && content.rows.length > 0) {
        addedRows.items.forEach((row, rowIdx) => {
          const rowContent = content.rows?.[rowIdx];
          if (rowContent && Array.isArray(rowContent)) {
            row.cells.items.forEach((cell, cellIdx) => {
              const cellContent = rowContent[cellIdx];
              const domParser = new DOMParser();
              const doc = domParser.parseFromString(
                cellContent || "",
                "text/html",
              );
              const paragraphs = doc.querySelectorAll("p");
              for (const para of paragraphs) {
                const newPara = cell.body.insertParagraph("", "Start");
                newPara.insertHtml(para.innerHTML, "Replace");
                newPara.font.size = parseInt(para.style.fontSize, 10) || 11;
                newPara.font.name = para.style.fontFamily || "Calibri";
              }
            });
          }
        });
        await context.sync();
      }

      await applyCommentsIfNeeded(
        context,
        mode,
        {
          paragraphId: paragraphIdAfterTable ?? paragraphIdBeforeTable!,
          comment,
        },
        table.getRange("Whole"),
      );

      return {
        success: true,
        message: "Rows added successfully",
      };
    }

    if (type === "column" && location) {
      table?.addColumns(location, numberOfItems);
      await applyCommentsIfNeeded(
        context,
        mode,
        {
          paragraphId: paragraphIdAfterTable ?? paragraphIdBeforeTable!,
          comment,
        },
        table.getRange("Whole"),
      );
      return {
        success: true,
        message: "Columns added successfully",
      };
    }

    return {
      success: false,
      message: "Invalid type",
    };
  });
};

const _removeTableRow = async (
  { paragraphId, comment }: ClientTools["removeTableRow"]["input"],
  mode: ChangeMode,
) => {
  return makeDocumentChange(async (context) => {
    // Get the paragraph
    const paragraph = await getParagraphByUniqueLocalId(context, paragraphId)
      .orTee((error) => {
        console.error("Error finding paragraph:", error);
      })
      .unwrapOr(null);

    if (!paragraph) {
      return {
        success: false,
        message: "Paragraph not found",
      };
    }

    // Get the parent table row
    const parentCell = paragraph.parentTableCellOrNullObject;
    parentCell.load("isNullObject");
    await context.sync();

    if (parentCell.isNullObject) {
      return {
        success: false,
        message: "The specified paragraph is not within a table row",
      };
    }

    parentCell.deleteRow();
    await context.sync();

    // Add comment before deletion
    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId, comment },
      paragraph.getRange(),
    );
    return {
      success: true,
      message: "Successfully removed table row",
    };
  });
};

const _getTableData = async (input: ClientTools["getTableData"]["input"]) => {
  return run(async (context) => {
    const table = await findTable(context, {
      paragraphIdAfterTable: input.paragraphIdAfterTable,
      paragraphIdBeforeTable: input.paragraphIdBeforeTable,
    })
      .orTee((error) => {
        console.error("Error finding table:", error);
      })
      .unwrapOr(undefined);

    if (!table) {
      return {
        html: undefined,
        success: false,
        message: "Table not found",
      };
    }

    return {
      data: table.toJSON(),
      success: true,
      message: "Table data retrieved successfully",
    };
  });
};

export const replaceEmptyCellInTable = async (
  context: Word.RequestContext,
  paragraph: Word.Paragraph,
  paragraphs: NodeListOf<HTMLParagraphElement>,
) => {
  const textContent = Array.from(paragraphs)
    .map((htmlParagraph) => htmlParagraph.textContent)
    .join("\v");

  paragraph.insertText(textContent, "Replace");
  await context.sync();
};

export { getTableFromParagraphs, _addToTable, _removeTableRow, _getTableData };
