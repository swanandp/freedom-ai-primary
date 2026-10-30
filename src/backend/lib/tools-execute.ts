import { Comment, DocumentElement, Paragraph } from "@/shared/tools/schema";
import {
  GetParagraphInput,
  GetParagraphOutput,
  CiteParagraphInput,
  DoParagraphOperationInput,
} from "@/shared/tools/tools";
import { webSearchExecute } from "@backend/agent/tavily/tavily-search-execute";

export const getCommentsExec = (comments?: Comment[]) => {
  return () => {
    return comments || [];
  };
};

export const getParagraphExec = (paragraphs?: DocumentElement[]) => {
  return ({ paragraphId }: GetParagraphInput): GetParagraphOutput => {
    const paragraph = paragraphs?.find(
      (p) => p.item_type === "PARAGRAPH" && p.id === paragraphId,
    );

    if (typeof paragraph !== "undefined") {
      return {
        paragraph: paragraph as Paragraph,
        success: true,
        message: undefined,
      };
    }

    const paragraphInTable = paragraphs
      ?.filter((p) => p.item_type === "TABLE")
      .find((table) =>
        table.rows.some((row) =>
          row.cells.some((cell) =>
            cell.paragraphs.some(
              (p) => p.id === paragraphId && p.item_type === "PARAGRAPH",
            ),
          ),
        ),
      );

    if (typeof paragraphInTable !== "undefined") {
      return {
        paragraph:
          paragraphInTable.rows
            .flatMap((row) => row.cells.flatMap((cell) => cell.paragraphs))
            .find((p) => p.id === paragraphId && p.item_type === "PARAGRAPH") ||
          null,
        success: true,
        message: undefined,
      };
    }

    return {
      paragraph: null,
      success: false,
      message: `Paragraph with ID ${paragraphId} not found`,
    };
  };
};

export const webSearchExec = () => {
  return async ({ query }: { query: string }) => {
    return webSearchExecute({ query });
  };
};

export const citeParagraphExec = (paragraphs?: DocumentElement[]) => {
  return async ({ paragraphIds, context }: CiteParagraphInput) => {
    // Find the referenced paragraphs
    const referencedParagraphs =
      paragraphs?.filter(
        (p) =>
          p.item_type === "PARAGRAPH" && p.id && paragraphIds?.includes(p.id),
      ) || [];

    return {
      success: true,
      message: `Cited ${referencedParagraphs.length} paragraphs${context ? ` for ${context}` : ""}`,
    };
  };
};

export const doParagraphOperationExec = (paragraphs?: DocumentElement[]) => {
  return async ({
    operation,
    paragraphId,
    newContent: _newContent,
  }: DoParagraphOperationInput) => {
    // Find the paragraph to edit
    const paragraph = paragraphs?.find(
      (p) => p.item_type === "PARAGRAPH" && p.id === paragraphId,
    );

    if (!paragraph) {
      return {
        success: false,
        message: `Paragraph with ID ${paragraphId} not found`,
      };
    }

    return {
      success: true,
      message: `Performed ${operation} operation on paragraph ${paragraphId}`,
    };
  };
};

export const getParagraphFormattingExec = (paragraphs?: DocumentElement[]) => {
  return ({ paragraphId }: { paragraphId: string }) => {
    console.log(`Getting formatting for paragraph ${paragraphId}`);

    const paragraph = paragraphs?.find(
      (p) => p.item_type === "PARAGRAPH" && p.id === paragraphId,
    );

    if (paragraph) {
      return {
        paragraph: paragraph,
        success: true,
        message: "Formatting retrieved successfully",
      };
    }

    return {
      paragraph: null,
      success: false,
      message: "Paragraph not found",
    };
  };
};

export const convertParagraphsToListExec = (
  _paragraphs?: DocumentElement[],
) => {
  return ({
    paragraphIds,
    numbering,
    level,
  }: {
    paragraphIds: string[];
    numbering: any;
    level: number;
  }) => {
    console.log(`Converting paragraphs to list: ${paragraphIds.join(", ")}`);
    console.log(`Numbering: ${JSON.stringify(numbering)}, Level: ${level}`);

    return {
      success: true,
      message: "Paragraphs converted to list successfully",
      listId: Math.floor(Math.random() * 1000), // Placeholder list ID
    };
  };
};

export const convertListToParagraphsExec = (
  _paragraphs?: DocumentElement[],
) => {
  return ({ paragraphIds }: { paragraphIds: string[] }) => {
    return {
      success: true,
      message: "List items converted to paragraphs successfully",
      convertedCount: paragraphIds.length,
    };
  };
};

export const updateListNumberingExec = (_paragraphs?: DocumentElement[]) => {
  return ({
    paragraphIds,
    numbering,
    level,
  }: {
    paragraphIds: string[];
    numbering: any;
    level: number;
  }) => {
    console.log(
      `Updating list numbering for paragraphs: ${paragraphIds.join(", ")}`,
    );
    console.log(`Numbering: ${JSON.stringify(numbering)}, Level: ${level}`);

    return {
      success: true,
      message: "List numbering updated successfully",
    };
  };
};

export const reorderListExec = (_paragraphs?: DocumentElement[]) => {
  return ({
    paragraphIds,
    orderType,
    sortedContent,
    changeDiff,
  }: {
    paragraphIds: string[];
    orderType: string;
    sortedContent: Record<string, string>;
    changeDiff: string;
  }) => {
    console.log(
      `Reordering list items for paragraphs: ${paragraphIds.join(", ")}`,
    );
    console.log(`Order type: ${orderType}`);
    console.log(`Sorted content:`, sortedContent);
    console.log(`Change diff:`, changeDiff);

    return {
      success: true,
      message: `Reordered list items according to ${orderType} order.`,
      changeDiff: changeDiff,
    };
  };
};
