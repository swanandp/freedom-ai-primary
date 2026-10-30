import type { ClientTools } from "@shared/tools/tools";
import { UIDataTypes, UIMessagePart } from "ai";

// Citation data type for tracking paragraph references
export interface CitationData {
  paragraphIds?: string[];
  pdfCitations?: Array<{
    attachmentId: string;
    pageNumber: number;
    textSnippet?: string;
  }>;
  context?: string;
  timestamp: number;
}

declare module "ai" {
  type UITool = ClientTools[keyof ClientTools];
  type UITools = Record<keyof ClientTools, UITool>;
  type UIDataTypes = { citations: CitationData };

  // Extend UIDataTypes to include citation data parts
  // interface UIDataTypes {
  //   citations: CitationData;
  // }

  interface UIMessage<
    METADATA = unknown,
    DATA_PARTS extends UIDataTypes = UIDataTypes,
    TOOLS extends UITools = UITools,
  > {
    parts: Array<UIMessagePart<DATA_PARTS, TOOLS>>;
  }
}
