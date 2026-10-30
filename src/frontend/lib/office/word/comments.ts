import { fromOffice, runResult } from "../helper";
import { OfficeError, OfficeErrorCode } from "@frontend/lib/error";

const readCommentCollectionInRange = (
  context: Word.RequestContext,
  range: Word.Range,
) =>
  fromOffice(
    context,
    () => range.getComments().load("items"),
    OfficeError.of(
      OfficeErrorCode.FAILED_TO_GET_COMMENTS,
      "Failed to get comments",
    ),
  );

const readCommentItems = (
  context: Word.RequestContext,
  collection: Word.CommentCollection,
) => {
  return fromOffice(
    context,
    () => {
      return collection.items.map((comment) => ({
        id: comment.id,
        authorName: comment.authorName,
        content: comment.content,
        paragraphs: comment.getRange().paragraphs.load("items"),
        replies: comment.replies.load("items"),
      }));
    },
    OfficeError.of(
      OfficeErrorCode.FAILED_TO_GET_COMMENTS,
      "Failed to read comment items",
    ),
  );
};

export function getComments() {
  return runResult((context) =>
    readCommentCollectionInRange(
      context,
      context.document.body.getRange("Content"),
    )
      .andThen((commentCollection) =>
        readCommentItems(context, commentCollection),
      )
      .map((comments) => {
        const processedComments = [];
        for (const comment of comments) {
          const paragraphIds: string[] = [];
          for (const { uniqueLocalId } of comment.paragraphs.items) {
            if (uniqueLocalId != null) {
              paragraphIds.push(uniqueLocalId);
            }
          }

          if (paragraphIds.length === 0) {
            console.warn(
              "comment missing paragraphs, cannot be mapped to paragraph id",
            );
            continue;
          }

          if (comment.paragraphs.items.length !== paragraphIds.length) {
            console.warn(
              "paragraphs missing uniqueLocalId, cannot be mapped to paragraph id: %d",
              comment.paragraphs.items.length - paragraphIds.length,
            );
          }

          processedComments.push({
            id: String(comment.id),
            author_name: comment.authorName,
            content: comment.content,
            paragraphs: paragraphIds,
            replies: comment.replies.items.map((reply) => ({
              id: String(reply.id),
              author_name: reply.authorName,
              content: reply.content,
              paragraphs: paragraphIds,
              parent_comment_id: String(comment.id),
            })),
          });
        }
        return processedComments;
      }),
  );
}
