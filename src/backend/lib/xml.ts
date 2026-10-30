import { DocumentElement, Paragraph, Table } from "@shared/tools/schema";

const paragraphToXML = (
  id: string,
  diffs: Paragraph["diffs"],
  marker?: string,
  level?: number,
  isTableOfContents?: boolean,
) => {
  let redline = "";
  for (let i = 0; i < diffs.length; i++) {
    const diff = diffs[i];
    if (!diff.removed && !diff.added) {
      redline += diff.value;
      continue;
    }

    if (diff.removed) {
      const next = diffs[i + 1];
      if (next && next.added && !next.removed) {
        redline += `<removed>${diff.value}</removed><added>${next.value}</added>`;
        i++; // Skip next diff
      } else {
        redline += `<removed>${diff.value}</removed>`;
      }
    } else if (diff.added) {
      redline += `<added>${diff.value}</added>`;
    }
  }

  const attrs = [`id="${id}"`];
  if (marker !== undefined) attrs.push(`marker="${marker}"`);
  if (level !== undefined) attrs.push(`level="${level}"`);
  if (isTableOfContents !== undefined && isTableOfContents)
    attrs.push(`toc="true"`);

  return `<p ${attrs.join(" ")}>${redline}</p>`;
};

const tableToXML = (rows: Table["rows"]) => {
  return `<table>${rows
    .map((row) => {
      return `<row>${row.cells
        .map((cell) => {
          return `<cell>${cell.paragraphs.map((p) => paragraphToXML(p.id || "unknown", p.diffs, p.marker, p.level, p.isTableOfContents)).join("")}</cell>`;
        })
        .join("")}</row>`;
    })
    .join("")}</table>`;
};

export function paragraphsToXML(paragraphs: DocumentElement[]) {
  return `<document-context>${paragraphs
    .map((p) => {
      if (p.item_type === "PARAGRAPH") {
        return paragraphToXML(
          p.id || "unknown",
          p.diffs,
          p.marker,
          p.level,
          p.isTableOfContents,
        );
      }

      if (p.item_type === "TABLE") {
        const table = tableToXML(p.rows);
        return table;
      }
      return "";
    })
    .join("")}</document-context>`;
}
