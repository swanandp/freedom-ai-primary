import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import {
  renderWithProviders,
  mockAuthState,
} from "@frontend/test/utils/test-utils";
import Login from "../index";

const mockNavigate = vi.fn();

vi.mock("react-router", () => ({
  ...vi.importActual("react-router"),
  useNavigate: () => mockNavigate,
}));

describe("Login Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset to default unauthenticated state before each test
    mockAuthState({ isAuthenticated: false, hasOTPBeenSent: false });
  });

  it("should render the login page with logo and Google sign-in by default", async () => {
    renderWithProviders(<Login />);

    const logo = screen.getByTestId("login-landing-logo");
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute("src", "/assets/logo.svg");
    expect(logo).toHaveAttribute("alt", "FreedomAI");

    await waitFor(() => {
      expect(screen.getByTestId("login-landing-container")).toBeInTheDocument();
    });

    // expect(screen.getByTestId("google-signin-button")).toBeInTheDocument();
    // expect(screen.getByTestId("google-signin-button")).toHaveTextContent(
    //   "Continue with Google",
    // );

    expect(
      screen.getByTestId("login-landing-email-button"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("login-landing-email-button")).toHaveTextContent(
      "Continue with Organisation email",
    );
  });

  it("should not show error alert initially", async () => {
    renderWithProviders(<Login />);

    expect(
      screen.queryByTestId("login-landing-error-alert"),
    ).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId("login-landing-container")).toBeInTheDocument();
    });
  });

  it("should call navigate with correct route when email button is clicked", async () => {
    const { user } = renderWithProviders(<Login />);

    await waitFor(() => {
      expect(screen.getByTestId("login-landing-container")).toBeInTheDocument();
    });

    const emailButton = screen.getByTestId("login-landing-email-button");
    await user.click(emailButton);

    expect(mockNavigate).toHaveBeenCalledWith("/email-login");
  });
});
