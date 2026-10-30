import { fromOffice } from "../helper";
import { OfficeError, OfficeErrorCode } from "@frontend/lib/error";

/**
 * Internal function to get a paragraph by its paragraph ID
 * @param context - Word request context
 * @param paragraphId - The paragraph ID of the paragraph
 * @returns Promise that resolves to the paragraph or an error
 */
function _getParagraphById(context: Word.RequestContext, paragraphId: string) {
  return fromOffice(
    context,
    () => context.document.getParagraphByUniqueLocalId(paragraphId),
    OfficeError.of(
      OfficeErrorCode.FAILED_TO_GET_PARAGRAPH_BY_ID,
      `Failed to get paragraph with paragraphId: ${paragraphId}`,
    ),
  );
}

/**
 * Gets a paragraph by its paragraph ID, trying both lowercase and uppercase variants
 * @param context - Word request context
 * @param paragraphId - The paragraph ID of the paragraph
 * @returns Promise that resolves to the paragraph or an error
 */
export function getParagraphById(
  context: Word.RequestContext,
  paragraphId: string,
) {
  return _getParagraphById(context, paragraphId.toLowerCase())
    .andThen(() => _getParagraphById(context, paragraphId.toUpperCase()))
    .mapErr(() => {
      /**
       * @todo handle error properly
       */
    });
}
