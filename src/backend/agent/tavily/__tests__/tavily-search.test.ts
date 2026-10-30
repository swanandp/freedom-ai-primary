import { describe, it, expect, vi } from "vitest";
import { tavilyToolsExecute } from "@backend/agent/tavily/tavily-search-execute";

// Mock the environment variable
vi.mock("@backend/lib/env", () => ({
  env: {
    TAVILY_API_KEY: "test-api-key",
  },
}));

describe("Tavily Search Integration", () => {
  it("should export Tavily tools execute functions", () => {
    expect(tavilyToolsExecute).toBeDefined();
    expect(tavilyToolsExecute.webSearchExecute).toBeDefined();
    expect(
      tavilyToolsExecute.webSearchExecute({ query: "test" }),
    ).resolves.toBeDefined();
  });
});
