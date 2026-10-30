import { describe, it, expect } from "vitest";

describe("Backend Test", () => {
  it("should run in node environment", () => {
    expect(typeof process).toBe("object");
    expect(typeof window).toBe("undefined");
  });
});
