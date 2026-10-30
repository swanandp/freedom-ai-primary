import { Button } from "@frontend/components/ui/button";
import { openAuthDialogAndWaitForMessage } from "@frontend/lib/office/office-dialog";
import { useState } from "react";
import { isDialogToParentMessage } from "@frontend/types/auth-messages";
import GoogleLogo from "@frontend/assets/icons/google-logo";
interface GoogleSignInProps {
  onError?: (error: string) => void;
  onSuccess?: (userId: string) => void;
  setErrorMessage: (errorMessage: string) => void;
}

const GoogleSignIn = ({
  onError,
  onSuccess,
  setErrorMessage,
}: GoogleSignInProps) => {
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMessage("");
    setIsLoading(true);

    try {
      const dialogUrl = `${window.location.origin}/dialog.html?provider=google`;
      const message = await openAuthDialogAndWaitForMessage(dialogUrl, {
        width: 60,
        height: 70,
      });

      if (isDialogToParentMessage(message)) {
        switch (message.type) {
          case "auth:success":
            onSuccess?.(message.userId);
            break;
          case "auth:error":
            onError?.(message.error);
            break;
          case "auth:cancel":
            onError?.("Sign-in was cancelled");
            break;
        }
      } else {
        onError?.("Invalid response from authentication dialog");
      }
    } catch (error: any) {
      console.error("[GoogleSignIn] handleGoogleSignIn error:", error);

      // The error message is already user-friendly from getDialogErrorMessage in office-dialog.ts
      const errorMessage =
        error.message || "Authentication failed. Please try again.";

      onError?.(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mt-4">
      <Button
        variant="outline"
        type="button"
        onClick={handleGoogleSignIn}
        className="w-full border-primary-active font-semibold text-primary-active"
        data-testid="google-signin-button"
        loading={isLoading}
      >
        <GoogleLogo />
        {isLoading ? "Continuing with Google..." : "Continue with Google"}
      </Button>
    </div>
  );
};

export default GoogleSignIn;
