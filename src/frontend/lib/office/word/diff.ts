import { Change, diffWords, diffWordsWithSpace } from "diff";
import { run } from "../helper";
import { getParagraphByUniqueLocalId } from "./paragraph";
import { ParagraphOperationType } from "@/shared/tools/tools";

export const getDiffs = (oldText: string, newText: string) => {
  const diffs = diffWordsWithSpace(oldText, newText);
  return diffs;
};

/**
 * Get current text content of a paragraph for diff calculation
 */
export const getCurrentParagraphText = async (
  paragraphId: string,
): Promise<string> => {
  return run(async (context) => {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      paragraphId,
    ).unwrapOr(null);

    if (!paragraph) {
      return "";
    }

    paragraph.load("text");
    await context.sync();

    return paragraph.text;
  }).catch(() => "");
};

/**
 * Get current header or footer content for diff calculation
 */
export const getCurrentHeaderFooterText = async (
  elementType: "header" | "footer",
): Promise<string> => {
  return run(async (context) => {
    const sections = context.document.sections;
    sections.load("items");
    await context.sync();

    if (sections.items.length === 0) {
      return "";
    }

    // Get the first section's primary header/footer
    const section = sections.items[0];
    const element =
      elementType === "header"
        ? section.getHeader(Word.HeaderFooterType.primary)
        : section.getFooter(Word.HeaderFooterType.primary);

    element.load("text");
    await context.sync();

    return element.text;
  }).catch(() => "");
};

/**
 * Get table structure summary for diff display
 */
export const getTableSummary = async (
  _paragraphIdBeforeTable?: string,
  _paragraphIdAfterTable?: string,
): Promise<string> => {
  return run(async (context) => {
    // Get all tables in the document
    const tables = context.document.body.tables;
    tables.load("items");
    await context.sync();

    if (tables.items.length === 0) {
      return "No tables found";
    }

    // For simplicity, use the first table
    // In production, we'd find the specific table near the specified paragraph
    const table = tables.items[0];
    table.load(["rowCount", "values"]);
    await context.sync();

    const columnCount = table.values[0]?.length || 0;
    return `Table: ${table.rowCount} rows × ${columnCount} columns`;
  }).catch(() => "No tables found");
};

/**
 * Get paragraph formatting details for diff display
 */
export const getParagraphFormattingSummary = async (
  paragraphId: string,
): Promise<string> => {
  return run(async (context) => {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      paragraphId,
    ).unwrapOr(null);

    if (!paragraph) {
      return "";
    }

    paragraph.load(["alignment", "style"]);
    const range = paragraph.getRange("Start");
    range.load(["font/bold", "font/name", "font/size", "font/italic"]);
    await context.sync();

    const parts: string[] = [];

    if (paragraph.alignment) {
      parts.push(`Alignment: ${paragraph.alignment}`);
    }

    if (range.font.name) {
      parts.push(`Font: ${range.font.name} ${range.font.size}pt`);
    }

    const styles: string[] = [];
    if (range.font.bold) styles.push("Bold");
    if (range.font.italic) styles.push("Italic");
    if (styles.length > 0) {
      parts.push(styles.join(", "));
    }

    return parts.join(" | ");
  }).catch(() => "");
};

/**
 * Calculate diff for paragraph operations (replace, delete, insert)
 */
export const getDiffForParagraphOperation = async (
  input: Record<string, unknown>,
): Promise<Change[]> => {
  const paragraphId = input.paragraphId as string | undefined;
  const operation = input.operation as ParagraphOperationType;
  const newContent = input.newContent as string | undefined;

  if (!paragraphId) {
    return [];
  }

  const currentText = await getCurrentParagraphText(paragraphId);

  if (operation === ParagraphOperationType.Replace && newContent) {
    return diffWords(currentText, newContent);
  } else if (operation === ParagraphOperationType.Delete) {
    return [
      {
        value: currentText,
        removed: true,
        added: false,
        count: currentText.split(/\s+/).length,
      },
    ];
  } else if (operation === ParagraphOperationType.Insert && newContent) {
    // For insert, show just the new content
    return [
      {
        value: newContent,
        added: true,
        removed: false,
        count: newContent.split(/\s+/).length,
      },
    ];
  }

  return [];
};

/**
 * Calculate diff for header/footer updates
 */
export const getDiffForUpdateHeaderFooter = async (
  input: Record<string, unknown>,
): Promise<Change[]> => {
  const elementType = input.elementType as "header" | "footer";
  const operation = input.operation as "add" | "update" | "remove";
  const content = input.content as string | undefined;

  const currentText = await getCurrentHeaderFooterText(elementType);

  if (operation === "remove") {
    return [
      {
        value: currentText,
        removed: true,
        added: false,
        count: currentText.split(/\s+/).length,
      },
    ];
  } else if ((operation === "add" || operation === "update") && content) {
    return diffWords(currentText, content);
  }

  return [];
};

/**
 * Calculate diff for table additions
 */
export const getDiffForAddToTable = async (
  input: Record<string, unknown>,
): Promise<Change[]> => {
  const type = input.type as "row" | "column";
  const numberOfItems = (input.numberOfItems as number) || 1;
  const summary = await getTableSummary(
    input.paragraphIdBeforeTable as string | undefined,
    input.paragraphIdAfterTable as string | undefined,
  );
  const additionText = ` → Adding ${numberOfItems} ${type}${numberOfItems > 1 ? "s" : ""}`;

  return [
    {
      value: summary,
      added: false,
      removed: false,
      count: summary.split(/\s+/).length,
    },
    {
      value: additionText,
      added: true,
      removed: false,
      count: additionText.split(/\s+/).length,
    },
  ];
};

/**
 * Calculate diff for paragraph formatting changes
 */
export const getDiffForFormatParagraph = async (
  input: Record<string, unknown>,
): Promise<Change[]> => {
  const paragraphId = input.paragraphId as string;
  const summary = await getParagraphFormattingSummary(paragraphId);

  // Build new formatting summary
  const newParts: string[] = [];

  if (input.alignment) {
    newParts.push(`Alignment: ${input.alignment}`);
  }

  if (input.font) {
    const font = input.font as Record<string, unknown>;
    if (font.name || font.size) {
      newParts.push(`Font: ${font.name || ""} ${font.size || ""}pt`.trim());
    }
  }

  const oldSummary = summary || "Current formatting";
  const newSummary = newParts.length > 0 ? newParts.join(" | ") : "";

  if (newSummary) {
    return diffWords(oldSummary, newSummary);
  }

  return [];
};

/**
 * Calculate diff for table row removals
 */
export const getDiffForRemoveTableRow = async (
  input: Record<string, unknown>,
): Promise<Change[]> => {
  const paragraphId = input.paragraphId as string;

  // Get the paragraph text to show what row will be removed
  const paragraphText = await getCurrentParagraphText(paragraphId);
  const displayText = paragraphText.trim() || "Empty row";
  const removalText = `Removing table row containing: "${displayText.substring(0, 50)}${displayText.length > 50 ? "..." : ""}"`;

  return [
    {
      value: removalText,
      removed: true,
      added: false,
      count: removalText.split(/\s+/).length,
    },
  ];
};
