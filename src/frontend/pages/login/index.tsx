// import { useState } from "react";
// import GoogleSignIn from "@frontend/pages/login/components/google-sign-in";
// import { useSession } from "@frontend/hooks/auth/useSession";
// import { Alert, AlertDescription } from "@frontend/components/ui/alert";
// import { TriangleAlert } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
import { useNavigate } from "react-router";

export type isLoggingIn = "email" | "google";

// const ERROR_MESSAGE_TIMEOUT_IN_MS = 5000;

const Login = () => {
  // const [errorMessage, setErrorMessage] = useState<string>("");

  // const { refetch: refetchSession } = useSession();
  const navigate = useNavigate();

  // const handleAuthError = (error: string): void => {
  //   setErrorMessage(error);

  //   // Auto-clear error after 10 seconds
  //   setTimeout(() => {
  //     setErrorMessage("");
  //   }, ERROR_MESSAGE_TIMEOUT_IN_MS);
  // };

  // const handleAuthSuccess = (userId: string): void => {
  //   console.log("[Login] Authentication successful, user id:", userId);

  //   setErrorMessage("");
  //   // Refetch session to trigger redirect via useAuthGuard
  //   refetchSession();
  // };

  const handleOrganisationEmailLogin = (): void => {
    navigate("/email-login");
  };

  return (
    <div className="flex h-full flex-col items-center justify-center bg-block-bg">
      <img
        src="/assets/logo.svg"
        alt="FreedomAI"
        className="h-10 w-auto pb-16"
        data-testid="login-landing-logo"
      />

      {/* Error Message Display */}
      {/*{errorMessage && (
        <Alert
          variant="destructive"
          className="mb-4 w-4/5"
          data-testid="login-landing-error-alert"
        >
          <TriangleAlert />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}*/}

      <div data-testid="login-landing-container" className="w-3/5">
        {/*<GoogleSignIn
          onError={handleAuthError}
          onSuccess={handleAuthSuccess}
          setErrorMessage={setErrorMessage}
        />*/}

        {/*<div className="flex flex-row items-center justify-between gap-3 py-4">
          <div className="w-full border-t-[1px] border-border-subtle" />
          <div className="flex flex-row items-center justify-center">
            <span className="text-sm text-neutral-mid">or</span>
          </div>
          <div className="w-full border-t-[1px] border-border-subtle" />
        </div>*/}

        <Button
          variant="outline"
          className="w-full"
          onClick={handleOrganisationEmailLogin}
          data-testid="login-landing-email-button"
        >
          Continue with Organisation email
        </Button>

        <Button
          variant="ghost"
          className="mt-3 w-full"
          onClick={() => navigate("/email-login")}
          data-testid="login-landing-register-button"
        >
          Register
        </Button>
      </div>
    </div>
  );
};

export default Login;
