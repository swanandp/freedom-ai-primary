import { getLoginAttemptInfo } from "supertokens-web-js/recipe/passwordless";

/**
 * If hasInitialOTPBeenSent returns true, it means that the user has already sent the initial OTP to themselves, and you can show the enter OTP form + resend OTP button
 *
 * @returns Promise that resolves to true if OTP has been sent
 */
export async function hasInitialOTPBeenSent(): Promise<boolean> {
  return (await getLoginAttemptInfo()) !== undefined;
}
