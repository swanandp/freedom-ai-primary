import React from "react";
import { render, RenderOptions } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { ThemeProvider } from "@frontend/navigation/providers/theme-provider";
import { vi } from "vitest";

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
        gcTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });

export interface MockAuthState {
  /** Whether user has a valid session */
  isAuthenticated?: boolean;
  /** Whether OTP has been sent */
  hasOTPBeenSent?: boolean;
  /** User ID for authenticated user */
  userId?: string;
  /** Whether to simulate loading state */
  isLoading?: boolean;
}

/**
 * Utility function to mock authentication state for testing
 * @param authState - The authentication state to mock
 */
export function mockAuthState(authState: MockAuthState = {}) {
  const {
    isAuthenticated = false,
    hasOTPBeenSent = false,
    userId = "test-user-id",
    isLoading = false,
  } = authState;

  // Import the modules that were already mocked in setup.ts
  const Session = vi.mocked(require("supertokens-web-js/recipe/session"));
  const Passwordless = vi.mocked(
    require("supertokens-web-js/recipe/passwordless"),
  );

  // Mock Session module methods
  Session.default.doesSessionExist = vi.fn().mockResolvedValue(isAuthenticated);
  Session.default.getUserId = vi
    .fn()
    .mockResolvedValue(isAuthenticated ? userId : null);

  // Mock Passwordless module methods
  const otpInfo = hasOTPBeenSent
    ? {
        deviceId: "test-device",
        preAuthSessionId: "test-session",
        flowType: "USER_INPUT_CODE" as const,
        tenantId: "public",
      }
    : undefined;

  Passwordless.getLoginAttemptInfo = vi.fn().mockResolvedValue(otpInfo);

  // If you need to simulate loading, you can add delays
  if (isLoading) {
    Session.default.doesSessionExist = vi
      .fn()
      .mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve(isAuthenticated), 100),
          ),
      );
  }
}

/**
 * Utility function to mock authentication errors for testing error scenarios
 * @param errorType - Type of error to simulate ('session' | 'passwordless' | 'thirdparty')
 * @param errorMessage - Custom error message
 */
export function mockAuthError(
  errorType: "session" | "passwordless" | "thirdparty",
  errorMessage = "Authentication error",
) {
  const error = new Error(errorMessage);
  (error as any).isSuperTokensGeneralError = true;

  // Import the modules that were already mocked in setup.ts
  const Session = vi.mocked(require("supertokens-web-js/recipe/session"));
  const Passwordless = vi.mocked(
    require("supertokens-web-js/recipe/passwordless"),
  );
  const ThirdParty = vi.mocked(require("supertokens-web-js/recipe/thirdparty"));

  switch (errorType) {
    case "session":
      Session.default.doesSessionExist = vi.fn().mockRejectedValue(error);
      break;
    case "passwordless":
      Passwordless.getLoginAttemptInfo = vi.fn().mockRejectedValue(error);
      break;
    case "thirdparty":
      ThirdParty.getAuthorisationURLWithQueryParamsAndSetState = vi
        .fn()
        .mockRejectedValue(error);
      break;
  }
}

/**
 * Custom render function with all the providers
 *
 * @link https://testing-library.com/docs/react-testing-library/setup#custom-render
 * @param ui - React component to render
 * @param options - Render options including initialEntries for router
 * @param options.initialEntries - Array of initial route entries for MemoryRouter
 */
export function renderWithProviders(
  ui: React.ReactNode,
  options?: Omit<RenderOptions, "wrapper"> & {
    initialEntries?: string[];
  },
) {
  const user = userEvent.setup();
  const queryClient = createTestQueryClient();
  const { initialEntries = ["/"], ...renderOptions } = options || {};

  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <MemoryRouter initialEntries={initialEntries}>
        <ThemeProvider defaultTheme="light">
          <QueryClientProvider client={queryClient}>
            {children}
          </QueryClientProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
  }

  const result = render(ui, {
    wrapper: Wrapper,
    ...renderOptions,
  });

  return {
    ...result,
    user,
    queryClient,
  };
}

// Re-export everything from React Testing Library
export * from "@testing-library/react";
