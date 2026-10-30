import { useState, useEffect } from "react";
import { AnimatedFullScreenLoader } from "@frontend/components/animated-full-screen-loader";
import { superTokensAppInit } from "@frontend/config/supertokens";
import { initOAuthFlow, handleOAuthCallback } from "@frontend/lib/auth";
import { AuthDialogMessenger } from "@frontend/lib/office/office-messaging";

/**
 * Dialog App that handles OAuth authentication flow for Office Add-ins.
 * Manages both the initial redirect to OAuth provider and processing the callback.
 */
export function DialogApp() {
  const [isOfficeReady, setIsOfficeReady] = useState(false);
  const [authStatus, setAuthStatus] = useState<
    "loading" | "redirecting" | "processing" | "error"
  >("loading");
  const [officeLoadError, setOfficeLoadError] = useState<string | null>(null);

  /**
   * Initializes Office.js and handles authentication flow once ready
   * SuperTokens is initialized AFTER Office is ready to prevent timing issues
   * @returns {Promise<void>} Promise that resolves when initialization is complete
   */
  const initializeAndHandleAuth = async (): Promise<void> => {
    // Set up a timeout for Office.js loading as a safety net
    const OFFICE_LOAD_TIMEOUT = 10000; // 10 seconds
    let timeoutId: NodeJS.Timeout;

    const timeoutPromise = new Promise<void>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error("Office.js failed to load within timeout period"));
      }, OFFICE_LOAD_TIMEOUT);
    });

    const officeReadyPromise = new Promise<void>((resolve, reject) => {
      // Check if Office is available and initialize (same pattern as app.tsx)
      if (typeof (window as any).Office !== "undefined") {
        (window as any).Office.onReady(() => {
          clearTimeout(timeoutId);
          resolve();
        });
      } else {
        // Office.js should always be available in dialogs - this is an error condition
        clearTimeout(timeoutId);
        reject(
          new Error(
            "Office.js not available - dialog should always have Office API loaded",
          ),
        );
      }
    });

    try {
      // Wait for either Office.js to be ready or timeout
      await Promise.race([officeReadyPromise, timeoutPromise]);
      setIsOfficeReady(true);

      // Initialize SuperTokens AFTER Office is ready - force init since dialog runs in separate browser context
      // This prevents timing issues where OAuth flow starts before SuperTokens is fully initialized
      superTokensAppInit(true);

      await handleAuthFlow();
    } catch (error) {
      console.error(
        "[initializeAndHandleAuth] Office.js loading failed:",
        error,
      );
      setOfficeLoadError(
        error instanceof Error ? error.message : "Failed to load Office.js",
      );
      AuthDialogMessenger.sendError(
        "Failed to initialize Office Add-in. Please refresh and try again.",
      );
    }
  };

  useEffect(() => {
    initializeAndHandleAuth();

    // Handle page unload - send cancel message if dialog is being closed unexpectedly
    // This follows Microsoft best practices for dialog cleanup and parent notification
    const handleBeforeUnload = () => {
      // Only send cancel if we're still in a loading state (not after success/error)
      if (
        authStatus === "loading" ||
        authStatus === "redirecting" ||
        authStatus === "processing"
      ) {
        AuthDialogMessenger.sendCancel();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [authStatus]);

  /**
   * Determines whether this is an initial OAuth request or a callback and handles accordingly
   * @returns {Promise<void>} Promise that resolves when auth flow is processed
   */
  const handleAuthFlow = async (): Promise<void> => {
    const urlParams = new URLSearchParams(window.location.search);
    const provider = urlParams.get("provider");
    const code = urlParams.get("code");
    const error = urlParams.get("error");

    // Check if this is an OAuth callback (has code or error parameters)
    if (code || error) {
      setAuthStatus("processing");

      if (error) {
        console.error("[handleAuthFlow] OAuth error:", error);
        AuthDialogMessenger.sendError(`Authentication failed: ${error}`);
        return;
      }

      // Process the OAuth callback
      await handleOAuthCallback();
    } else if (provider) {
      setAuthStatus("redirecting");

      // Start the OAuth flow
      await initOAuthFlow(provider);
    } else {
      console.error(
        "[handleAuthFlow] No provider specified and no callback detected",
      );
      AuthDialogMessenger.sendError("Invalid authentication request");
    }
  };

  /**
   * Gets the appropriate title based on current auth status and Office loading state
   * @returns {string} The title to display
   */
  const getLoadingTitle = (): string => {
    if (officeLoadError) {
      return "Office Add-in Error";
    }

    if (!isOfficeReady) {
      return "Loading Office Add-in…";
    }

    switch (authStatus) {
      case "loading":
        return "Initializing authentication…";
      case "redirecting":
        return "Redirecting to authentication provider…";
      case "processing":
        return "Processing authentication…";
      case "error":
        return "Authentication error";
      default:
        return "Loading…";
    }
  };

  return <AnimatedFullScreenLoader title={getLoadingTitle()} show={true} />;
}
