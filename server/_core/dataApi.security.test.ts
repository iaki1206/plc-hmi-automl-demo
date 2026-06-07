import { describe, expect, it, vi } from "vitest";

describe("callDataApi (security)", () => {
  it("rejects unsafe apiId values", async () => {
    vi.resetModules();
    process.env.BUILT_IN_FORGE_API_URL = "https://api.example.com/";
    process.env.BUILT_IN_FORGE_API_KEY = "test-key";

    const { callDataApi } = await import("./dataApi");
    await expect(callDataApi("")).rejects.toThrow(/apiId/i);
    await expect(callDataApi("..")).rejects.toThrow(/apiId/i);
    await expect(callDataApi("../etc/passwd")).rejects.toThrow(/apiId/i);
    await expect(callDataApi("/absolute")).rejects.toThrow(/apiId/i);
    await expect(callDataApi("bad id")).rejects.toThrow(/apiId/i);
    await expect(callDataApi("a".repeat(129))).rejects.toThrow(/apiId/i);
  });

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

    const { callDataApi } = await import("./dataApi");
    await expect(
      callDataApi("Youtube/search", { query: { q: "x" } })
    ).rejects.toThrow(/forge.*url/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
