import { ClientTools } from "@/shared/tools/tools";
import {
  applyCommentsIfNeeded,
  getParagraphByUniqueLocalId,
} from "./paragraph";
import { ChangeMode } from "../modes";

export const _convertParagraphsToList = async (
  context: Word.RequestContext,
  input: ClientTools["convertParagraphsToList"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["convertParagraphsToList"]["output"]> => {
  const paragraph = await getParagraphByUniqueLocalId(
    context,
    input.paragraphIds[0],
  ).unwrapOr(null);

  if (!paragraph) {
    return {
      success: false,
      message: `Paragraph with ID ${input.paragraphIds[0]} not found.`,
    };
  }

  paragraph.load("listOrNullObject,listItemOrNullObject");
  await context.sync();

  if (!paragraph.listOrNullObject.isNullObject) {
    paragraph.listOrNullObject.load("id");
    await context.sync();
    const listId = paragraph.listOrNullObject.id;

    for (let i = 1; i < input.paragraphIds.length; i++) {
      const para = await getParagraphByUniqueLocalId(
        context,
        input.paragraphIds[i],
      ).unwrapOr(null);

      if (!para) {
        return {
          success: false,
          message: `Paragraph with ID ${input.paragraphIds[i]} not found.`,
        };
      }
      para.attachToList(listId, paragraph.listItemOrNullObject.level);
    }
    await context.sync();

    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId: input.paragraphIds[0], comment: input.comment },
      paragraph.getRange("Whole"),
    );

    return {
      success: true,
      message: `Converted paragraphs to list with ID ${listId.toString()}.`,
      listId,
    };
  } else {
    const list = paragraph.startNewList();
    list.setLevelNumbering(input.level, input.numbering);
    await context.sync();

    for (let i = 1; i < input.paragraphIds.length; i++) {
      const para = await getParagraphByUniqueLocalId(
        context,
        input.paragraphIds[i],
      ).unwrapOr(null);

      if (!para) {
        return {
          success: false,
          message: `Paragraph with ID ${input.paragraphIds[i]} not found.`,
        };
      }

      para.attachToList(list.id, input.level);
    }
    await context.sync();

    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId: input.paragraphIds[0], comment: input.comment },
      paragraph.getRange("Whole"),
    );

    return {
      success: true,
      message: `Converted paragraphs to new list with ID ${list.id.toString()}.`,
      listId: list.id,
    };
  }
};

export const _convertListToParagraphs = async (
  context: Word.RequestContext,
  input: ClientTools["convertListToParagraphs"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["convertListToParagraphs"]["output"]> => {
  let convertedCount = 0;
  const errors: string[] = [];

  let firstParagraph = null;
  for (const paragraphId of input.paragraphIds) {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      paragraphId,
    ).unwrapOr(null);

    if (!firstParagraph) {
      firstParagraph = paragraph;
    }

    if (!paragraph) {
      errors.push(`Paragraph with ID ${paragraphId} not found.`);
      continue;
    }

    paragraph.load("listOrNullObject,listItemOrNullObject,isListItem");
    await context.sync();

    if (!paragraph.isListItem || paragraph.listOrNullObject.isNullObject) {
      errors.push(`Paragraph with ID ${paragraphId} is not part of any list.`);
      continue;
    }

    try {
      // Detach the paragraph from the list
      paragraph.detachFromList();
      convertedCount++;
    } catch (error) {
      errors.push(
        `Failed to detach paragraph ${paragraphId} from list: ${error}`,
      );
    }
  }

  await context.sync();

  // Apply comment to the first successfully converted paragraph
  if (convertedCount > 0) {
    if (firstParagraph) {
      await applyCommentsIfNeeded(
        context,
        mode,
        { paragraphId: input.paragraphIds[0], comment: input.comment },
        firstParagraph.getRange("Whole"),
      );
    }
  }

  const hasErrors = errors.length > 0;
  const message = hasErrors
    ? `Converted ${convertedCount} list items to paragraphs. Errors: ${errors.join("; ")}`
    : `Successfully converted ${convertedCount} list items to paragraphs.`;

  return {
    success: convertedCount > 0,
    message,
    convertedCount,
  };
};

export const _updateListNumbering = async (
  context: Word.RequestContext,
  input: ClientTools["updateListNumbering"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["updateListNumbering"]["output"]> => {
  let hasSetNumberingForLevel = false;
  for (const paragraphId of input.paragraphIds) {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      paragraphId,
    ).unwrapOr(null);

    if (!paragraph) {
      return {
        success: false,
        message: `Paragraph with ID ${paragraphId} not found.`,
      };
    }

    paragraph.load("listOrNullObject,listItemOrNullObject");
    await context.sync();

    if (paragraph.listOrNullObject.isNullObject) {
      return {
        success: false,
        message: `Paragraph with ID ${paragraphId} is not part of any list.`,
      };
    }

    if (!hasSetNumberingForLevel && input.numbering) {
      paragraph.listOrNullObject.setLevelNumbering(
        input.level || 0,
        input.numbering,
      );
      await context.sync();
    }

    paragraph.listItemOrNullObject.set({
      level: input.level || 0,
    });
    await context.sync();
  }

  const paragraph = await getParagraphByUniqueLocalId(
    context,
    input.paragraphIds[0],
  ).unwrapOr(null);

  if (paragraph) {
    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId: input.paragraphIds[0], comment: input.comment },
      paragraph.getRange("Whole"),
    );
  }

  return {
    success: true,
    message: `Updated numbering of list items at level ${input.level || 0}.`,
  };
};

export const _reorderList = async (
  context: Word.RequestContext,
  input: ClientTools["reorderList"]["input"],
  mode: ChangeMode,
): Promise<ClientTools["reorderList"]["output"]> => {
  // Validate sortedContent is provided and has all paragraph IDs
  if (!input.sortedContent || Object.keys(input.sortedContent).length === 0) {
    return {
      success: false,
      message:
        "sortedContent is required and must contain sorted text for each paragraph.",
    };
  }

  // Collect all paragraphs and their properties
  const paragraphData: Array<{
    paragraph: Word.Paragraph;
    id: string;
    text: string;
    isListItem: boolean;
  }> = [];

  for (const paragraphId of input.paragraphIds) {
    const paragraph = await getParagraphByUniqueLocalId(
      context,
      paragraphId,
    ).unwrapOr(null);

    if (!paragraph) {
      return {
        success: false,
        message: `Paragraph with ID ${paragraphId} not found.`,
      };
    }

    // Load text and check if it's a list item
    paragraph.load("text,isListItem");
    await context.sync();

    // Validate that sortedContent exists for this paragraph
    if (!input.sortedContent[paragraphId]) {
      return {
        success: false,
        message: `Missing sortedContent for paragraph ID: ${paragraphId}`,
      };
    }

    paragraphData.push({
      paragraph,
      id: paragraphId,
      text: paragraph.text.trim(),
      isListItem: paragraph.isListItem,
    });
  }

  // The paragraphIds array defines the NEW order after sorting
  // We need to replace each paragraph's text so that:
  // - paragraph at position i gets the text from the paragraphId at position i in the sorted order
  //
  // Example: If original order is [P1="Cherry", P2="Apple", P3="Banana"]
  // And sorted order is [P2="Apple", P3="Banana", P1="Cherry"]
  // Then paragraphIds = [P2, P3, P1] and:
  // - P1 (at position 0) should get text from sortedContent[P2] = "Apple"
  // - P2 (at position 1) should get text from sortedContent[P3] = "Banana"
  // - P3 (at position 2) should get text from sortedContent[P1] = "Cherry"

  // Check if reordering is needed by comparing current order with sorted order
  const currentOrder = paragraphData.map((p) => p.id);
  const needsReorder = !currentOrder.every(
    (id, index) => id === input.paragraphIds[index],
  );

  if (!needsReorder) {
    // Still check if text updates are needed
    let hasTextChanges = false;
    for (const paraData of paragraphData) {
      const sortedText = input.sortedContent[paraData.id];
      if (sortedText && sortedText !== paraData.text.trim()) {
        hasTextChanges = true;
        break;
      }
    }

    if (!hasTextChanges) {
      return {
        success: true,
        message: "List items are already in the correct order.",
        changeDiff: input.changeDiff,
      };
    }
  }

  // Replace text content for each paragraph
  // For paragraph at original position i, it should get text from sortedContent[paragraphIds[i]]
  let firstParagraph: Word.Paragraph | null = null;

  for (let i = 0; i < paragraphData.length; i++) {
    const currentParaData = paragraphData[i];

    // The paragraphId that should be at position i in the sorted order
    const targetParagraphId = input.paragraphIds[i];

    // Get the sorted text for this target paragraph
    const sortedText = input.sortedContent[targetParagraphId];

    if (!sortedText) {
      return {
        success: false,
        message: `Missing sortedContent for paragraph ID: ${targetParagraphId}`,
      };
    }

    // Skip if text is already correct
    if (sortedText === currentParaData.text.trim()) {
      continue;
    }

    if (!firstParagraph) {
      firstParagraph = currentParaData.paragraph;
    }

    if (currentParaData.isListItem) {
      // For actual list items, replace only the content to preserve list formatting
      const contentRange = currentParaData.paragraph.getRange("Content");
      contentRange.insertText(sortedText, "Replace");
      await context.sync();
    } else {
      // For numbered paragraphs (not list items), replace the whole text
      // The sortedText from LLM should already include the updated numbering
      const wholeRange = currentParaData.paragraph.getRange("Whole");
      wholeRange.insertText(sortedText, "Replace");
      await context.sync();
    }
  }

  // Apply comment to the first paragraph
  if (firstParagraph) {
    await applyCommentsIfNeeded(
      context,
      mode,
      { paragraphId: input.paragraphIds[0], comment: input.comment },
      firstParagraph.getRange("Whole"),
    );
  }

  return {
    success: true,
    message: `Reordered list items according to ${input.orderType} order.`,
    changeDiff: input.changeDiff,
  };
};
