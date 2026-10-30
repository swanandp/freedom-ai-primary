import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@frontend/components/ui/button";
import { Alert, AlertDescription } from "@frontend/components/ui/alert";
import { TriangleAlert, ArrowLeft } from "lucide-react";
import EmailLoginForm from "@frontend/pages/email-login/components/email-login-form";
import OTPInput from "@frontend/pages/email-login/components/otp-input";

export type EmailLoginStep = "email" | "otp";

const ERROR_MESSAGE_HIDE_TIMEOUT_IN_MS = 5000;

const EmailLogin = () => {
  const [currentStep, setCurrentStep] = useState<EmailLoginStep>("email");
  const [errorMessage, setErrorMessage] = useState<string>("");

  const navigate = useNavigate();

  const handleBackToLogin = () => {
    navigate("/");
  };

  const handleAuthError = (error: string): void => {
    setErrorMessage(error);

    // Auto-clear error after 5 seconds
    setTimeout(() => {
      setErrorMessage("");
    }, ERROR_MESSAGE_HIDE_TIMEOUT_IN_MS);
  };

  const handleStepChange = (step: EmailLoginStep): void => {
    setCurrentStep(step);
  };

  return (
    <div className="flex h-full flex-col items-center justify-center bg-block-bg">
      {/* Back Button */}
      <div className="absolute top-4 left-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleBackToLogin}
          data-testid="email-login-back-button"
        >
          <ArrowLeft size={16} color="var(--primary)" />
        </Button>
      </div>

      {/* Logo */}
      <img
        src="/assets/logo.svg"
        alt="FreedomAI"
        className="mb-4 h-10 w-auto"
        data-testid="email-login-logo"
      />

      <div className="mb-10 text-center">
        <h1 className="mb-1 text-lg font-semibold text-primary">
          Sign Up or Log In to FreedomAI
        </h1>
        <p className="text-xs text-secondary">Start your legal AI journey</p>
      </div>

      <div className="w-3/5">
        <EmailLoginForm
          onStepChange={handleStepChange}
          onError={handleAuthError}
          currentStep={currentStep}
        />

        {currentStep === "otp" && <OTPInput />}
      </div>

      {/* Error Message Display */}
      {errorMessage && (
        <Alert
          variant="destructive"
          className="mt-6 mb-4 w-3/5"
          data-testid="error-alert"
        >
          <TriangleAlert />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default EmailLogin;
