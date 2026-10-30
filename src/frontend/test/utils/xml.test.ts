import { describe, it, expect } from "vitest";
import { paragraphsToXML } from "@backend/lib/xml";
import { diffWords } from "diff";
import { Paragraph, Table } from "@shared/tools/schema";

describe("paragraphsToXML", () => {
  const createParagraph = (id: string, diffs: any[]): Paragraph => ({
    id,
    diffs,
    item_type: "PARAGRAPH",
    font: {},
    style: { textAlign: "left" },
    metadata: { ccpParastyle: "Normal" },
  });

  it("should handle replacement in the middle", () => {
    const original = "The Sky is Pink.";
    const modified = "The Sky is Blue.";
    const diffs = diffWords(original, modified);
    const result = paragraphsToXML([createParagraph("p1", diffs)]);
    const expectedXML = `<document-context><p id="p1">The Sky is <removed>Pink</removed><added>Blue</added>.</p></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle insertion", () => {
    const original = "The Sky is Pink.";
    const modified = "The Sky is very Pink.";
    const diffs = diffWords(original, modified);
    const result = paragraphsToXML([createParagraph("p-insert", diffs)]);
    const expectedXML = `<document-context><p id="p-insert">The Sky is <added>very </added>Pink.</p></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle removal from the middle", () => {
    const original = "The Sky is very Pink.";
    const modified = "The Sky is Pink.";
    const diffs = diffWords(original, modified);
    const result = paragraphsToXML([createParagraph("p2", diffs)]);
    const expectedXML = `<document-context><p id="p2">The Sky is <removed>very </removed>Pink.</p></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle removal from the start", () => {
    const original = "Indeed, The Sky is Pink.";
    const modified = "The Sky is Pink.";
    const diffs = diffWords(original, modified);
    const result = paragraphsToXML([createParagraph("p3", diffs)]);
    const expectedXML = `<document-context><p id="p3"><removed>Indeed, </removed>The Sky is Pink.</p></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle removal from the end", () => {
    const original = "The Sky is Pink, indeed.";
    const modified = "The Sky is Pink.";
    const diffs = diffWords(original, modified);
    const result = paragraphsToXML([createParagraph("p4", diffs)]);
    const expectedXML = `<document-context><p id="p4">The Sky is Pink<removed>, indeed</removed>.</p></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle replacement at the start", () => {
    const original = "Wow, The Sky is Pink.";
    const modified = "Hey, The Sky is Pink.";
    const diffs = diffWords(original, modified);
    const result = paragraphsToXML([createParagraph("p5", diffs)]);
    const expectedXML = `<document-context><p id="p5"><removed>Wow</removed><added>Hey</added>, The Sky is Pink.</p></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle replacement at the end", () => {
    const original = "The Sky is Pink.";
    const modified = "The Sky is Blue.";
    const diffs = diffWords(original, modified);
    const result = paragraphsToXML([createParagraph("p6", diffs)]);
    const expectedXML = `<document-context><p id="p6">The Sky is <removed>Pink</removed><added>Blue</added>.</p></document-context>`;
    expect(result).toBe(expectedXML);
  });
});

describe("tableToXML", () => {
  const createTable = (rows: Table["rows"]): Table => ({
    item_type: "TABLE",
    rows,
  });

  const createParagraph = (id: string, diffs: any[]): Paragraph => ({
    id,
    diffs,
    item_type: "PARAGRAPH",
    font: {},
    style: { textAlign: "left" },
    metadata: { ccpParastyle: "Normal" },
  });

  it("should handle simple table with single row and cell", () => {
    const original = "Cell content";
    const modified = "Cell content";
    const diffs = diffWords(original, modified);

    const table = createTable([
      {
        cells: [
          {
            paragraphs: [createParagraph("cell1-p1", diffs)],
          },
        ],
      },
    ]);

    const result = paragraphsToXML([table]);
    const expectedXML = `<document-context><table><row><cell><p id="cell1-p1">Cell content</p></cell></row></table></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle table with multiple cells in a row", () => {
    const cell1Original = "First cell";
    const cell1Modified = "First cell";
    const cell1Diffs = diffWords(cell1Original, cell1Modified);

    const cell2Original = "Second cell";
    const cell2Modified = "Second cell";
    const cell2Diffs = diffWords(cell2Original, cell2Modified);

    const table = createTable([
      {
        cells: [
          {
            paragraphs: [createParagraph("cell1-p1", cell1Diffs)],
          },
          {
            paragraphs: [createParagraph("cell2-p1", cell2Diffs)],
          },
        ],
      },
    ]);

    const result = paragraphsToXML([table]);
    const expectedXML = `<document-context><table><row><cell><p id="cell1-p1">First cell</p></cell><cell><p id="cell2-p1">Second cell</p></cell></row></table></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle table with multiple rows", () => {
    const row1Cell1Original = "Row 1, Cell 1";
    const row1Cell1Modified = "Row 1, Cell 1";
    const row1Cell1Diffs = diffWords(row1Cell1Original, row1Cell1Modified);

    const row2Cell1Original = "Row 2, Cell 1";
    const row2Cell1Modified = "Row 2, Cell 1";
    const row2Cell1Diffs = diffWords(row2Cell1Original, row2Cell1Modified);

    const table = createTable([
      {
        cells: [
          {
            paragraphs: [createParagraph("r1c1-p1", row1Cell1Diffs)],
          },
        ],
      },
      {
        cells: [
          {
            paragraphs: [createParagraph("r2c1-p1", row2Cell1Diffs)],
          },
        ],
      },
    ]);

    const result = paragraphsToXML([table]);
    const expectedXML = `<document-context><table><row><cell><p id="r1c1-p1">Row 1, Cell 1</p></cell></row><row><cell><p id="r2c1-p1">Row 2, Cell 1</p></cell></row></table></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle table with changes in cell content", () => {
    const original = "Old content";
    const modified = "New content";
    const diffs = diffWords(original, modified);

    const table = createTable([
      {
        cells: [
          {
            paragraphs: [createParagraph("changed-cell", diffs)],
          },
        ],
      },
    ]);

    const result = paragraphsToXML([table]);
    const expectedXML = `<document-context><table><row><cell><p id="changed-cell"><removed>Old</removed><added>New</added> content</p></cell></row></table></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle table with multiple paragraphs in a cell", () => {
    const para1Original = "First paragraph";
    const para1Modified = "First paragraph";
    const para1Diffs = diffWords(para1Original, para1Modified);

    const para2Original = "Second paragraph";
    const para2Modified = "Second paragraph";
    const para2Diffs = diffWords(para2Original, para2Modified);

    const table = createTable([
      {
        cells: [
          {
            paragraphs: [
              createParagraph("cell1-p1", para1Diffs),
              createParagraph("cell1-p2", para2Diffs),
            ],
          },
        ],
      },
    ]);

    const result = paragraphsToXML([table]);
    const expectedXML = `<document-context><table><row><cell><p id="cell1-p1">First paragraph</p><p id="cell1-p2">Second paragraph</p></cell></row></table></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle complex table with 2x2 grid", () => {
    const createCellContent = (content: string, id: string) => {
      const diffs = diffWords(content, content);
      return {
        paragraphs: [createParagraph(id, diffs)],
      };
    };

    const table = createTable([
      {
        cells: [
          createCellContent("Header 1", "h1"),
          createCellContent("Header 2", "h2"),
        ],
      },
      {
        cells: [
          createCellContent("Data 1", "d1"),
          createCellContent("Data 2", "d2"),
        ],
      },
    ]);

    const result = paragraphsToXML([table]);
    const expectedXML = `<document-context><table><row><cell><p id="h1">Header 1</p></cell><cell><p id="h2">Header 2</p></cell></row><row><cell><p id="d1">Data 1</p></cell><cell><p id="d2">Data 2</p></cell></row></table></document-context>`;
    expect(result).toBe(expectedXML);
  });

  it("should handle table with paragraphs that have no id", () => {
    const original = "No ID content";
    const modified = "No ID content";
    const diffs = diffWords(original, modified);

    const paragraphWithoutId = createParagraph("", diffs);
    paragraphWithoutId.id = null;

    const table = createTable([
      {
        cells: [
          {
            paragraphs: [paragraphWithoutId],
          },
        ],
      },
    ]);

    const result = paragraphsToXML([table]);
    const expectedXML = `<document-context><table><row><cell><p id="unknown">No ID content</p></cell></row></table></document-context>`;
    expect(result).toBe(expectedXML);
  });
});
