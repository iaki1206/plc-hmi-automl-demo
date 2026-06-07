import { describe, expect, it, vi } from "vitest";

describe("maps makeRequest (security)", () => {
  it("rejects unsafe endpoint values", async () => {
    vi.resetModules();
    process.env.BUILT_IN_FORGE_API_URL = "https://api.example.com/";
    process.env.BUILT_IN_FORGE_API_KEY = "test-key";

    const { makeRequest } = await import("./map");
    await expect(makeRequest("//evil.example.com", {})).rejects.toThrow(
      /endpoint/i
    );
    await expect(makeRequest("/../admin", {})).rejects.toThrow(/endpoint/i);
    await expect(makeRequest("/not-allowed", {})).rejects.toThrow(/endpoint/i);
  });
});
