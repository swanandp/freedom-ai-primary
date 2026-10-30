/**
 * Message types for communication between Office Dialog and Task Pane
 * during OAuth authentication flows.
 */
export type DialogToParentMessage =
  | { type: "auth:success"; userId: string }
  | { type: "auth:error"; error: string }
  | { type: "auth:cancel" };

/**
 * Type guard to check if a message is a valid DialogToParentMessage
 * @param {unknown} message - The message to check
 * @returns {boolean} - True if the message is a valid DialogToParentMessage
 */
export function isDialogToParentMessage(
  message: unknown,
): message is DialogToParentMessage {
  if (typeof message !== "object" || message === null) {
    return false;
  }

  const msg = message as any;
  return (
    (msg.type === "auth:success" && typeof msg.userId === "string") ||
    (msg.type === "auth:error" && typeof msg.error === "string") ||
    msg.type === "auth:cancel"
  );
}
