import { run } from "./helper";

enum ChangeMode {
  TRACK_CHANGES = "TRACK_CHANGES",
  TRACK_AND_COMMENT = "TRACK_CHANGES_AND_COMMENT",
  NO_TRACKING = "NO_TRACKING",
  NO_TRACKING_AND_COMMENT = "NO_TRACKING_AND_COMMENT",
}

function makeDocumentChange<T>(
  operation: (context: Word.RequestContext) => Promise<T>,
) {
  return run(async (context) => {
    const result = await operation(context);
    return result;
  });
}

function withTrackingMode<T>(
  trackingMode: Word.ChangeTrackingMode,
  operation: (context: Word.RequestContext) => Promise<T>,
) {
  return run(async (context) => {
    context.document.load("changeTrackingMode");
    await context.sync();

    let originalMode: Word.ChangeTrackingMode;
    try {
      originalMode = context.document
        .changeTrackingMode as Word.ChangeTrackingMode;
      context.document.changeTrackingMode = trackingMode;
      await context.sync();
    } catch (error) {
      console.error("TRACKING: Error setting tracking mode", error);
      return {
        success: false,
        message: "Error setting tracking mode",
      };
    }

    const result = await operation(context);
    context.document.changeTrackingMode = originalMode;
    return result;
  });
}

export { ChangeMode, makeDocumentChange, withTrackingMode };
