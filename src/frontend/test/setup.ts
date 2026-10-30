import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@frontend/test/utils/test-utils";
import { OfficeMockObject } from "office-addin-mock";

// Clean up after each test
afterEach(() => {
  cleanup(); // Refer - https://testing-library.com/docs/react-testing-library/setup#auto-cleanup-in-vitest
  vi.clearAllMocks();
  vi.unstubAllEnvs(); // Clean up environment variable stubs
});

// Mock frontend environment variables
vi.stubEnv("VITE_HOST", "http://localhost:3000");

// Mock Office.js using office-addin-mock for comprehensive Office API simulation
const officeMockData = {
  onReady: vi.fn((callback) => {
    setTimeout(() => callback({ host: "Word", platform: "PC" }), 0);
    return Promise.resolve({ host: "Word", platform: "PC" });
  }),
  context: {
    document: {},
    application: {},
  },
};

const officeMock = new OfficeMockObject(officeMockData);

Object.defineProperty(window, "Office", {
  value: officeMock,
  writable: true,
});

// Mock SuperTokens core module
vi.mock("supertokens-web-js", () => ({
  default: {
    init: vi.fn(),
  },
}));

// Mock the SuperTokens config module to prevent initialization during imports
vi.mock("@frontend/config/supertokens", () => ({
  superTokensAppInit: vi.fn(),
}));

// Mock SuperTokens Session module
vi.mock("supertokens-web-js/recipe/session", () => ({
  default: {
    init: vi.fn(() => ({})), // Return empty recipe config
    doesSessionExist: vi.fn().mockResolvedValue(false), // Default to no session
    signOut: vi.fn().mockResolvedValue(undefined),
    getAccessToken: vi.fn().mockResolvedValue(null),
    getUserId: vi.fn().mockResolvedValue(null),
  },
}));

// Mock SuperTokens Passwordless module
vi.mock("supertokens-web-js/recipe/passwordless", () => ({
  default: {
    init: vi.fn(() => ({})), // Return empty recipe config
  },
  getLoginAttemptInfo: vi.fn().mockResolvedValue(undefined), // Default to no OTP attempt
  createCode: vi.fn().mockResolvedValue({ status: "OK" }),
  resendCode: vi.fn().mockResolvedValue({ status: "OK" }),
  consumeCode: vi
    .fn()
    .mockResolvedValue({ status: "OK", user: { id: "test-user" } }),
  clearLoginAttemptInfo: vi.fn().mockResolvedValue(undefined),
}));

// Mock SuperTokens ThirdParty module
vi.mock("supertokens-web-js/recipe/thirdparty", () => ({
  default: {
    init: vi.fn(() => ({})), // Return empty recipe config
  },
  getAuthorisationURLWithQueryParamsAndSetState: vi
    .fn()
    .mockResolvedValue("https://provider.com/auth"),
  signInAndUp: vi
    .fn()
    .mockResolvedValue({ status: "OK", user: { id: "test-user" } }),
}));
