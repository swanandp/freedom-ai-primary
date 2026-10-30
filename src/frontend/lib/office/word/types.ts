export enum ITEM_TYPE {
  LOADED_PARAGRAPH = "LOADED_PARAGRAPH",
  PARAGRAPH = "PARAGRAPH",
}

export interface ILoadedParagraph {
  item_type: ITEM_TYPE.LOADED_PARAGRAPH | string;
  baseText: string;
  paragraph: Word.Paragraph; // Office.js paragraph object
  styleName: string;
  font: Word.Font; // Office.js font object
  alignment: Word.Alignment | string; // Alignment type (could be string or enum)
  originalText?: OfficeExtension.ClientResult<string>; // Optional original text for comparison
  reviewedText?: OfficeExtension.ClientResult<string>; // Optional reviewed text for comparison
  paragraphCellCoordinates?: { rowIndex: number; cellIndex: number };
  isTableOfContents?: boolean; // Detected after loading fields, before sync context is lost
}
