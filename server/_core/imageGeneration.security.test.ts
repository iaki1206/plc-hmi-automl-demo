import { describe, expect, it, vi } from "vitest";

describe("generateImage (security)", () => {
  it("blocks localhost forge base URL in production before making a request", async () => {
    vi.resetModules();
    process.env.NODE_ENV = "production";
    process.env.BUILT_IN_FORGE_API_URL = "http://localhost:1234/";
    process.env.BUILT_IN_FORGE_API_KEY = "test-key";

    const fetchSpy = vi.fn(async () => {
      throw new Error("network should not be called");
    });
    // @ts-expect-error test shim
    globalThis.fetch = fetchSpy;

    const { generateImage } = await import("./imageGeneration");
    await expect(generateImage({ prompt: "x" })).rejects.toThrow(/forge/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

