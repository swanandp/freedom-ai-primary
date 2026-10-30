import { Paragraph, DocumentElement } from "@shared/tools/schema";
import uniqWith from "lodash/uniqWith";
import isEqual from "lodash/isEqual";

/**
 * Extracts unique styles from document paragraphs
 * @param paragraphs - Array of document elements
 * @returns Array of unique style and font combinations
 */
export function extractDocumentStyles(
  paragraphs: DocumentElement[],
): Array<{ style: Paragraph["style"]; font: Paragraph["font"] }> {
  return uniqWith(
    paragraphs.reduce<
      Array<{ style: Paragraph["style"]; font: Paragraph["font"] }>
    >(
      (
        acc: Array<{ style: Paragraph["style"]; font: Paragraph["font"] }>,
        element: DocumentElement,
      ) => {
        if (element.item_type === "PARAGRAPH") {
          acc.push({
            style: element.style,
            font: element.font,
          });
        }
        return acc;
      },
      [],
    ),
    isEqual,
  );
}
