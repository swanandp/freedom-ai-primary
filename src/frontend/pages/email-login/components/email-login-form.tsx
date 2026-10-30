import { createCode } from "supertokens-web-js/recipe/passwordless";
import { Button } from "@frontend/components/ui/button";
import { Input } from "@frontend/components/ui/input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@frontend/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { EmailLoginStep } from "..";
import { Pencil } from "lucide-react";
import { useState } from "react";

const formSchema = z.object({
  email: z
    .email({
      message: "Please enter a valid email address.",
    })
    .min(1, {
      message: "Email is required.",
    }),
});

interface EmailLoginFormProps {
  onStepChange: (step: EmailLoginStep) => void;
  onError: (errorMessage: string) => void;
  currentStep: EmailLoginStep;
}

const EmailLoginForm = ({
  onStepChange,
  onError,
  currentStep,
}: EmailLoginFormProps) => {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
    },
  });

  const [isCheckingEmail, setIsCheckingEmail] = useState(false);

  const handleEditEmail = () => {
    onStepChange("email");
  };

  const proceedWithOTPCreation = async (email: string) => {
    try {
      const response = await createCode({
        email,
      });

      if (response.status === "SIGN_IN_UP_NOT_ALLOWED") {
        // the reason string is a user friendly message
        // about what went wrong. It can also contain a support code which users
        // can tell you so you know why their sign in / up was not allowed.
        console.error(
          "[EmailLoginForm] handleEmailLogin SIGN_IN_UP_NOT_ALLOWED:",
          response.reason,
        );
        onError?.(response.reason);
      } else {
        // OTP sent successfully.
        onStepChange("otp");
      }
    } catch (err: any) {
      if (err.isSuperTokensGeneralError === true) {
        // this may be a custom error message sent from the API by you,
        // or if the input email / phone number is not valid.
        console.error("[EmailLoginForm] handleEmailLogin error:", err);
        onError(err.message);
      } else {
        onError?.("Something went wrong. Please try again.");
      }
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    onError("");
    setIsCheckingEmail(true);

    try {
      // Proceed with OTP for both existing (login) and new (signup) users
      await proceedWithOTPCreation(values.email);
    } catch (err: any) {
      onError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsCheckingEmail(false);
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="w-full"
        data-testid="email-login-form"
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="mb-6">
              <FormLabel className="text-xs text-primary">Email</FormLabel>

              <FormControl>
                <div className="relative">
                  <Input
                    type="email"
                    placeholder="Enter Email"
                    data-testid="email-input"
                    disabled={currentStep === "otp"}
                    className={currentStep === "otp" ? "truncate pr-10" : ""}
                    {...field}
                  />
                  {currentStep === "otp" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={handleEditEmail}
                      className="absolute top-1/2 right-2 h-6 w-6 -translate-y-1/2 transform p-0 text-gray-400 hover:text-gray-600"
                      data-testid="edit-email-button"
                    >
                      <Pencil size={14} />
                    </Button>
                  )}
                </div>
              </FormControl>

              <FormDescription className="text-xs">
                {currentStep === "email"
                  ? "Use your organisation email"
                  : "Enter the verification code sent to your email"}
              </FormDescription>

              <FormMessage />
            </FormItem>
          )}
        />

        {currentStep === "email" && (
          <Button
            variant="default"
            type="submit"
            disabled={!form.watch("email") || form.watch("email").trim() === ""}
            className="w-full rounded-lg py-3"
            data-testid="continue-button"
            loading={form.formState.isSubmitting || isCheckingEmail}
          >
            Continue
          </Button>
        )}
      </form>
    </Form>
  );
};

export default EmailLoginForm;
