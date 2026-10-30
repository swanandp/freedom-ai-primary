import {
  getAuthorisationURLWithQueryParamsAndSetState,
  signInAndUp,
} from "supertokens-web-js/recipe/thirdparty";
import { AuthDialogMessenger } from "@frontend/lib/office/office-messaging";

/**
 * Initiates OAuth flow by redirecting to the provider's authorization URL
 * @param provider - The OAuth provider (e.g., 'google')
 * @returns Promise that resolves when redirect is initiated
 */
export async function initOAuthFlow(provider: string): Promise<void> {
  try {
    // Add a small delay to ensure SuperTokens is fully ready
    // This helps prevent timing issues on first click
    await new Promise((resolve) => setTimeout(resolve, 300));

    const authUrl = await getAuthorisationURLWithQueryParamsAndSetState({
      thirdPartyId: provider,
      // This is where provider should redirect the user back after login or error.
      // This URL goes on the provider's dashboard like Google Cloud Console as well.
      frontendRedirectURI: `${import.meta.env.VITE_HOST}/dialog.html`,
    });

    // Redirect the user to provider for auth.
    window.location.assign(authUrl);
  } catch (err: any) {
    console.error("[initOAuthFlow] error:", err);

    const errorMessage =
      err.isSuperTokensGeneralError === true
        ? err.message
        : "Failed to initiate authentication";

    AuthDialogMessenger.sendError(errorMessage);
  }
}

/**
 * Handles OAuth callback after user returns from provider
 * @returns Promise that resolves when callback is processed
 */
export async function handleOAuthCallback(): Promise<void> {
  try {
    const response = await signInAndUp();

    if (response.status === "OK") {
      if (
        response.createdNewRecipeUser &&
        response.user.loginMethods.length === 1
      ) {
        // New user sign up successful
        // TODO: We don't support sign ups yet so this condition should likely never happen. Discuss if we should throw an error here or let it pass.
      } else {
        // Existing user sign in successful
      }

      AuthDialogMessenger.sendSuccess(response.user.id);
    } else if (response.status === "SIGN_IN_UP_NOT_ALLOWED") {
      // the reason string is a user friendly message
      // about what went wrong. It can also contain a support code which users
      // can tell you so you know why their sign in / up was not allowed.
      AuthDialogMessenger.sendError(response.reason);
    } else {
      // SuperTokens requires that the third party provider gives an email for the user.
      // If that's not the case, sign up / in will fail.

      // As a hack to solve this, you can override the backend functions to create a fake email for the user.
      AuthDialogMessenger.sendError(
        "No email provided by social login. Please use another form of login or contact support.",
      );
    }
  } catch (err: any) {
    console.error("[handleOAuthCallback] error:", err);

    if (err.isSuperTokensGeneralError === true) {
      // This may be a custom error message sent from the API
      AuthDialogMessenger.sendError(err.message);
    } else {
      AuthDialogMessenger.sendError("Authentication failed. Please try again.");
    }
  }
}
