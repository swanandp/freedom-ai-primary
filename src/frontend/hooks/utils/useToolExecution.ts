import { ToolUIPart, UITools, getToolName, isToolUIPart } from "ai";
import { ChangeMode } from "@frontend/lib/office/modes";
import {
  doParagraphOperation,
  updateHeaderFooter,
  addComment,
  addToTable,
  removeTableRow,
  formatParagraph,
  formatRange,
  formatRangeAll,
  acceptAllSuggestions,
  convertParagraphsToList,
  convertListToParagraphs,
  updateListNumbering,
  reorderList,
  findAndReplaceAll,
  removeHyperlink,
  addHyperlink,
} from "@frontend/lib/office/tools-execute";

import { ClientTools } from "@shared/tools/tools";
import { run } from "@/frontend/lib/office/helper";

const routeToolExecution = async (
  toolName: keyof ClientTools,
  toolInput: unknown,
  mode: ChangeMode,
): Promise<unknown> => {
  switch (toolName) {
    case "doParagraphOperation":
      return await doParagraphOperation(
        toolInput as ClientTools["doParagraphOperation"]["input"],
        mode,
      );

    case "updateHeaderFooter":
      return await updateHeaderFooter(
        toolInput as ClientTools["updateHeaderFooter"]["input"],
        mode,
      );

    case "addComment":
      return await addComment(toolInput as ClientTools["addComment"]["input"]);

    case "acceptAllSuggestions":
      return await acceptAllSuggestions(
        toolInput as ClientTools["acceptAllSuggestions"]["input"],
      );

    case "addToTable":
      return await addToTable(
        toolInput as ClientTools["addToTable"]["input"],
        mode,
      );

    case "removeTableRow":
      return await removeTableRow(
        toolInput as ClientTools["removeTableRow"]["input"],
        mode,
      );

    case "formatParagraph":
      return await formatParagraph(
        toolInput as ClientTools["formatParagraph"]["input"],
        mode,
      );

    case "formatRange":
      return await formatRange(
        toolInput as ClientTools["formatRange"]["input"],
        mode,
      );

    case "formatRangeAll":
      return await formatRangeAll(
        toolInput as ClientTools["formatRangeAll"]["input"],
        mode,
      );

    case "convertParagraphsToList":
      return await convertParagraphsToList(
        toolInput as ClientTools["convertParagraphsToList"]["input"],
        mode,
      );

    case "convertListToParagraphs":
      return await convertListToParagraphs(
        toolInput as ClientTools["convertListToParagraphs"]["input"],
        mode,
      );

    case "updateListNumbering":
      return await updateListNumbering(
        toolInput as ClientTools["updateListNumbering"]["input"],
        mode,
      );

    case "reorderList":
      return await reorderList(
        toolInput as ClientTools["reorderList"]["input"],
        mode,
      );

    case "findAndReplaceAll":
      return await findAndReplaceAll(
        toolInput as ClientTools["findAndReplaceAll"]["input"],
        mode,
      );

    case "removeHyperlink":
      return await removeHyperlink(
        toolInput as ClientTools["removeHyperlink"]["input"],
        mode,
      );

    case "addHyperlink":
      return await addHyperlink(
        toolInput as ClientTools["addHyperlink"]["input"],
        mode,
      );

    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
};

export const _executeTool = async (
  toolPart: ToolUIPart<UITools>,
  mode: ChangeMode,
  onStart?: (toolName: string, toolId: string) => void,
  onSuccess?: (toolName: string, toolId: string, output: unknown) => void,
  onError?: (toolName: string, toolId: string, error: Error) => void,
): Promise<unknown> => {
  // Validate tool part
  if (!isToolUIPart(toolPart)) {
    const error = new Error("Invalid tool part provided");
    onError?.("unknown", "unknown", error);
    throw error;
  }

  const toolName = getToolName(toolPart) as keyof ClientTools;
  const toolId = toolPart.toolCallId || `tool_${Date.now()}`;

  onStart?.(toolName, toolId);

  try {
    // Execute the tool
    const output = await routeToolExecution(toolName, toolPart.input, mode);

    // Invoke onSuccess callback
    onSuccess?.(toolName, toolId, output);

    return output;
  } catch (error) {
    // Convert error to Error type
    const errorObject =
      error instanceof Error ? error : new Error(String(error));

    // Invoke onError callback
    onError?.(toolName, toolId, errorObject);

    // Re-throw to allow consumer to handle if needed
    throw errorObject;
  }
};

export const withTrackingMode = () => {
  return run(async (context) => {
    context.document.load("changeTrackingMode");
    await context.sync();

    let originalMode: Word.ChangeTrackingMode;
    originalMode = context.document
      .changeTrackingMode as Word.ChangeTrackingMode;
    context.document.changeTrackingMode = Word.ChangeTrackingMode.trackAll;
    await context.sync();

    return async () => {
      context.document.changeTrackingMode = originalMode;
      await context.sync();
    };
  });
};

export const batchExecuteTool = async (
  toolParts: ToolUIPart<UITools>[],
  mode: ChangeMode,
  onStart?: (toolName: string, toolId: string) => void,
  onSuccess?: (toolName: string, toolId: string, output: unknown) => void,
  onError?: (toolName: string, toolId: string, error: Error) => void,
): Promise<unknown> => {
  let revertMode;
  if (
    mode === ChangeMode.TRACK_AND_COMMENT ||
    mode === ChangeMode.TRACK_CHANGES
  ) {
    revertMode = await withTrackingMode();
  }
  // Set executing state and invoke onStart callback
  for (const part of toolParts) {
    console.log("Processing part:", part);
    if (isToolUIPart(part) && part.state === "input-available") {
      await _executeTool(part, mode, onStart, onSuccess, onError);
    }
  }
  await revertMode?.();
  // Reset executing state
  return Promise.resolve();
};
