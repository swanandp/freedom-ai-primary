/**
 * Creates a user-friendly error message based on Office dialog error codes.
 * Follows the error codes documented in the Microsoft Office Add-ins documentation.
 *
 * @param errorCode - The Office dialog error code from asyncResult.error.code or eventArgs.error
 * @param defaultMessage - Default message if code is unknown (optional)
 * @returns User-friendly error message
 * @see {@link https://learn.microsoft.com/en-us/office/dev/add-ins/develop/dialog-handle-errors-events | Handle errors and events in the Office dialog box}
 */
function getDialogErrorMessage(
  errorCode: number,
  defaultMessage = "Dialog error occurred",
): string {
  switch (errorCode) {
    case 12002:
      return "The dialog was directed to a page that doesn't exist or couldn't load, or the URL syntax is invalid.";
    case 12003:
      return "The dialog was directed to a URL with HTTP protocol. HTTPS is required.";
    case 12004:
      return "The dialog domain is not trusted. The domain must be the same as the host page (including protocol and port number).";
    case 12005:
      return "The dialog URL uses HTTP protocol. HTTPS is required.";
    case 12006:
      return "Dialog was closed by the user or returned a Cross-Origin-Opener-Policy: same-origin response header.";
    case 12007:
      return "A dialog box is already open from this host window. Only one dialog can be open at a time.";
    case 12009:
      return "The user chose to ignore the dialog box. This can happen in Office on the web where users may choose not to allow the add-in to present a dialog.";
    case 12011:
      return "The user's browser configuration is blocking popups. This commonly happens with Edge Legacy or Safari with popup blocking enabled.";
    default:
      return `${defaultMessage} (Code: ${errorCode})`;
  }
}

/**
 * Opens an Office dialog to a same-origin URL and awaits a structured message.
 * Implements comprehensive error handling following Microsoft Office Add-ins best practices.
 *
 * @param url - Absolute or same-origin relative URL of the dialog page (must use HTTPS)
 * @param options - Optional configuration object
 * @param options.width - Width percentage of screen (default: 50)
 * @param options.height - Height percentage of screen (default: 50)
 * @returns Promise that resolves with the dialog message or rejects with detailed error
 * @see {@link https://learn.microsoft.com/en-us/office/dev/add-ins/develop/dialog-api-in-office-add-ins | Use the Office dialog API}
 * @see {@link https://learn.microsoft.com/en-us/office/dev/add-ins/develop/dialog-handle-errors-events | Handle errors and events in the Office dialog box}
 */
export async function openAuthDialogAndWaitForMessage(
  url: string,
  options: { width?: number; height?: number } = {},
): Promise<any> {
  const { width = 50, height = 50 } = options;

  return new Promise((resolve, reject) => {
    Office.context.ui.displayDialogAsync(
      url,
      {
        height,
        width,
        displayInIframe: false, // Always false for auth dialogs
      },
      (asyncResult) => {
        // Handle errors from displayDialogAsync call
        if (asyncResult.status === Office.AsyncResultStatus.Failed) {
          const errorCode = asyncResult.error?.code;
          const errorMessage = errorCode
            ? getDialogErrorMessage(errorCode, "Failed to open dialog")
            : asyncResult.error?.message || "Failed to open dialog";

          reject(new Error(errorMessage));
          return;
        }

        if (!asyncResult.value) {
          reject(
            new Error(
              "Dialog creation succeeded but no dialog object was returned",
            ),
          );
          return;
        }

        const dialog = asyncResult.value;

        // Handle messages from the dialog
        dialog.addEventHandler(
          Office.EventType.DialogMessageReceived,
          (messageEvent) => {
            if ("message" in messageEvent) {
              try {
                const data = JSON.parse(messageEvent.message);
                resolve(data);
              } catch {
                resolve(messageEvent.message);
              }
            }
            dialog.close();
          },
        );

        // Handle dialog events (errors and events inside the dialog)
        dialog.addEventHandler(
          Office.EventType.DialogEventReceived,
          (eventArgs) => {
            if ("error" in eventArgs) {
              const errorMessage = getDialogErrorMessage(
                eventArgs.error,
                "Dialog error occurred",
              );
              reject(new Error(errorMessage));
            }
          },
        );
      },
    );
  });
}
