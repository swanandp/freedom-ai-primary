import { DialogToParentMessage } from "@frontend/types/auth-messages";

/**
 * Helpers used INSIDE the dialog to communicate back to the task pane.
 */
export const DialogMessenger = {
  /**
   * Send a structured JSON payload back to the task pane.
   * @param {unknown} payload Serializable payload (will be JSON.stringified).
   * @returns {void} Nothing.
   */
  sendToParent(payload: unknown): void {
    const message = JSON.stringify(payload);
    Office.context.ui.messageParent(message);
  },
};

/**
 * Auth-specific dialog messaging utilities
 */
export const AuthDialogMessenger = {
  /**
   * Sends success message with user id to parent window
   * @param userId - The authenticated user's ID
   */
  sendSuccess(userId: string): void {
    const message: DialogToParentMessage = {
      type: "auth:success",
      userId,
    };
    DialogMessenger.sendToParent(message);
  },

  /**
   * Sends error message to parent window
   * @param error - The error message to send
   */
  sendError(error: string): void {
    const message: DialogToParentMessage = {
      type: "auth:error",
      error,
    };
    DialogMessenger.sendToParent(message);
  },

  /**
   * Sends cancel message to parent window
   */
  sendCancel(): void {
    const message: DialogToParentMessage = {
      type: "auth:cancel",
    };
    DialogMessenger.sendToParent(message);
  },
};
