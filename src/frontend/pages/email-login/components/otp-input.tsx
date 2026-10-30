import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  resendCode,
  clearLoginAttemptInfo,
  consumeCode,
} from "supertokens-web-js/recipe/passwordless";
import { useSession } from "@frontend/hooks/auth/useSession";
import { Button } from "@frontend/components/ui/button";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@frontend/components/ui/input-otp";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@frontend/components/ui/form";

const OTP_LENGTH = 6;
const RESEND_OTP_COOLDOWN_SECONDS = 30;

const FormSchema = z.object({
  pin: z.string().min(6, {
    message: "Your one-time password must be 6 characters.",
  }),
});

const OTPInput = () => {
  const [countdown, setCountdown] = useState(RESEND_OTP_COOLDOWN_SECONDS);
  const [isResending, setIsResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<"idle" | "sending" | "sent">(
    "idle",
  );
  const [hasInvalidCode, setHasInvalidCode] = useState(false);

  const { invalidateSession } = useSession();
  const navigate = useNavigate();

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      pin: "",
    },
  });

  const onSubmit = async (data: z.infer<typeof FormSchema>) => {
    try {
      const response = await consumeCode({
        userInputCode: data.pin,
      });

      if (response.status === "OK") {
        // we clear the login attempt info that was added when the createCode function
        // was called since the login was successful.
        await clearLoginAttemptInfo();
        if (
          response.createdNewRecipeUser &&
          response.user.loginMethods.length === 1
        ) {
          console.info("[OTPInput] onSubmit - SIGN UP SUCCESS");
        } else {
          console.info("[OTPInput] onSubmit - SIGN IN SUCCESS");
        }

        invalidateSession();
        navigate("/home/assistant/conversations/new");
      } else if (response.status === "INCORRECT_USER_INPUT_CODE_ERROR") {
        // the user entered an invalid OTP
        const errorMessage = `Invalid code. You've ${
          response.maximumCodeInputAttempts -
          response.failedCodeInputAttemptCount
        } attempts left`;

        setHasInvalidCode(true);
        form.setError("pin", { message: errorMessage });
        form.setValue("pin", ""); // Clear the OTP input
      } else if (response.status === "EXPIRED_USER_INPUT_CODE_ERROR") {
        // it can come here if the entered OTP was correct, but has expired because
        // it was generated too long ago.
        const errorMessage =
          "Old OTP entered. Please regenerate a new one and try again";
        form.setError("pin", { message: errorMessage });
        form.setValue("pin", ""); // Clear the OTP input
      } else {
        // this can happen if the user tried an incorrect OTP too many times.
        // or if it was denied due to security reasons in case of automatic account linking

        // we clear the login attempt info that was added when the createCode function
        // was called - so that if the user does a page reload, they will now see the
        // enter email / phone UI again.
        await clearLoginAttemptInfo();

        const errorMessage = "Login failed. Please try again";
        form.setError("pin", { message: errorMessage });
        form.setValue("pin", ""); // Clear the OTP input
      }
    } catch (err: any) {
      form.setValue("pin", ""); // Clear the OTP input
      if (err.isSuperTokensGeneralError === true) {
        // this may be a custom error message sent from the API by you.
        form.setError("pin", { message: err.message });
      } else {
        const errorMessage = "Oops! Something went wrong.";
        form.setError("pin", { message: errorMessage });
      }
    }
  };

  const getInputSlotClassName = () => {
    const baseClasses = "h-9 w-9 rounded-lg border-1 text-xs font-semibold";
    const errorClasses = "border-red-600 bg-red-50 text-red-700";
    const normalClasses =
      "border-border-subtle bg-back-bg focus:border-primary";

    return `${baseClasses} ${hasInvalidCode ? errorClasses : normalClasses}`;
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || isResending) return;

    try {
      setIsResending(true);
      setResendStatus("sending");
      setHasInvalidCode(false);
      form.clearErrors("pin");
      form.setValue("pin", "");

      const response = await resendCode();

      if (response.status === "RESTART_FLOW_ERROR") {
        // this can happen if the user has already successfully logged in into
        // another device whilst also trying to login to this one.

        // we clear the login attempt info that was added when the createCode function
        // was called - so that if the user does a page reload, they will now see the
        // enter email / phone UI again.
        await clearLoginAttemptInfo();
        form.setError("pin", { message: "Login failed. Please try again" });
        setResendStatus("idle");
      } else {
        // OTP resent successfully.
        setResendStatus("sent");
        // Show "✅ Sent" for 1 second, then start countdown
        setTimeout(() => {
          setResendStatus("idle");
          setCountdown(RESEND_OTP_COOLDOWN_SECONDS);
        }, 1000);
      }
    } catch (err: any) {
      if (err.isSuperTokensGeneralError === true) {
        // this may be a custom error message sent from the API by you.
        form.setError("pin", { message: err.message });
      } else {
        form.setError("pin", { message: "Oops! Something went wrong." });
      }
      setResendStatus("idle");
    } finally {
      setIsResending(false);
    }
  };

  // Countdown timer effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => {
        setCountdown(countdown - 1);
      }, 1000);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [countdown]);

  const shouldAutoSubmit = () => {
    const pin = form.watch("pin");
    const hasErrors = form.formState.errors.pin;

    return (
      pin &&
      pin.length === OTP_LENGTH &&
      !form.formState.isSubmitting &&
      !hasErrors
    );
  };

  // Auto-submit when OTP is fully entered
  useEffect(() => {
    if (shouldAutoSubmit()) {
      form.handleSubmit(onSubmit)();
    }
  }, [
    form.watch("pin"),
    form.formState.isSubmitting,
    form.formState.errors.pin,
    form,
    onSubmit,
  ]);

  const getResendButtonLabel = () => {
    if (resendStatus === "sending") {
      return "Resending OTP...";
    }

    if (countdown > 0) {
      return `Resend Code in ${countdown < 10 ? `0${countdown}` : countdown}s`;
    }

    if (resendStatus === "sent" && countdown === 0) {
      return "Sent code successfully";
    }

    return "Resend code";
  };

  return (
    <div className="w-full" data-testid="otp-container">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name="pin"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs text-primary">
                  Enter OTP
                </FormLabel>

                <FormControl>
                  <InputOTP
                    maxLength={6}
                    pattern={REGEXP_ONLY_DIGITS}
                    {...field}
                    onChange={(value) => {
                      field.onChange(value);
                      if (hasInvalidCode) {
                        setHasInvalidCode(false);
                        form.clearErrors("pin");
                      }
                    }}
                  >
                    <InputOTPGroup className="gap-2">
                      {Array.from({ length: 6 }, (_, i) => (
                        <InputOTPSlot
                          key={i}
                          index={i}
                          className={getInputSlotClassName()}
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </FormControl>

                {!form.formState.isSubmitting && (
                  <div className="pt-2 text-left">
                    <Button
                      variant="link"
                      size="sm"
                      type="button"
                      onClick={handleResendOtp}
                      disabled={countdown > 0}
                      className={`p-0 tabular-nums`}
                      loading={isResending}
                    >
                      {getResendButtonLabel()}
                    </Button>
                  </div>
                )}
                <FormMessage className="font-medium text-red-700" />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            disabled={
              !form.watch("pin") ||
              form.watch("pin").length !== OTP_LENGTH ||
              form.formState.isSubmitting
            }
            className="w-full"
            loading={form.formState.isSubmitting}
          >
            Continue
          </Button>
        </form>
      </Form>
    </div>
  );
};

export default OTPInput;
