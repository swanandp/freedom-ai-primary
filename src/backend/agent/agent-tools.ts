import { tool } from "ai";
import {
  clientTools,
  getComments,
  getParagraph,
  webSearch,
  citeParagraph,
} from "@shared/tools/tools";
import { Comment, DocumentElement } from "@shared/tools/schema";
import { getCommentsExec, getParagraphExec } from "@backend/lib/tools-execute";
import { webSearchExecute } from "@backend/agent/tavily/tavily-search-execute";

/**
 * Creates tool configuration for the unified agent
 * Combines all available tools with proper execution context
 */
export const agentTools = ({
  comments = [],
  paragraphs = [],
  onCiteParagraph,
}: {
  comments?: Comment[];
  paragraphs?: DocumentElement[];
  onCiteParagraph?: (
    paragraphIds?: string[],
    pdfCitations?: Array<{
      attachmentId: string;
      pageNumber: number;
      textSnippet?: string;
    }>,
    context?: string,
  ) => void;
}) => {
  return {
    // Client tools for document manipulation
    ...clientTools,

    // Get comments with execution context
    getComments: tool({
      ...getComments,
      execute: getCommentsExec(comments),
    }),

    // Get paragraph with execution context
    getParagraph: tool({
      ...getParagraph,
      execute: getParagraphExec(paragraphs),
    }),

    // Web search for external information
    webSearch: tool({
      ...webSearch,
      execute: async ({ query }) => {
        return webSearchExecute({ query });
      },
    }),

    // Citation tool for source attribution
    citeParagraph: tool({
      ...citeParagraph,
      execute: async ({ paragraphIds, pdfCitations, context }) => {
        // Validate that paragraph IDs exist in the document (if provided)
        let validIds: string[] = [];
        if (paragraphIds && paragraphIds.length > 0) {
          validIds = paragraphIds.filter((id) =>
            paragraphs.some((p) => p.item_type === "PARAGRAPH" && p.id === id),
          );
        }

        // Validate PDF citations (if provided)
        let validPdfCitations:
          | Array<{
              attachmentId: string;
              pageNumber: number;
              textSnippet?: string;
            }>
          | undefined;
        if (pdfCitations && pdfCitations.length > 0) {
          // Basic validation: ensure page numbers are positive
          validPdfCitations = pdfCitations.filter(
            (citation) => citation.pageNumber > 0 && citation.attachmentId,
          );
        }

        // At least one type of citation must be valid
        if (
          validIds.length === 0 &&
          (!validPdfCitations || validPdfCitations.length === 0)
        ) {
          return {
            success: false,
            message:
              "No valid citations provided (neither paragraph IDs nor PDF citations)",
          };
        }

        // Trigger citation emission via callback
        if (onCiteParagraph) {
          onCiteParagraph(
            validIds.length > 0 ? validIds : undefined,
            validPdfCitations && validPdfCitations.length > 0
              ? validPdfCitations
              : undefined,
            context,
          );
        }

        const parts: string[] = [];
        if (validIds.length > 0) {
          parts.push(`${validIds.length} paragraph(s)`);
        }
        if (validPdfCitations && validPdfCitations.length > 0) {
          parts.push(`${validPdfCitations.length} PDF citation(s)`);
        }

        return {
          success: true,
          message: `Cited ${parts.join(" and ")}`,
        };
      },
    }),
  };
};
