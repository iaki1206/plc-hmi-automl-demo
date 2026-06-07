import { describe, expect, it, vi } from "vitest";

describe("storage helpers (security)", () => {
  it("rejects path traversal in keys before upload", async () => {
    vi.resetModules();
    process.env.BUILT_IN_FORGE_API_URL = "https://api.example.com/";
    process.env.BUILT_IN_FORGE_API_KEY = "test-key";

    const fetchSpy = vi.fn(async () => {
      throw new Error("network should not be called");
    });
    // @ts-expect-error test shim
    globalThis.fetch = fetchSpy;

    const { storagePut } = await import("./storage");
    await expect(
      storagePut("../secrets.txt", "x", "text/plain")
    ).rejects.toThrow(/storage key/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("validates returned download URLs to avoid SSRF", async () => {
    vi.resetModules();
    process.env.BUILT_IN_FORGE_API_URL = "https://api.example.com/";
    process.env.BUILT_IN_FORGE_API_KEY = "test-key";

    const fetchSpy = vi.fn(async (input: any) => {
      const url = String(input);
      if (url.includes("v1/storage/downloadUrl")) {
        return {
          ok: true,
          json: async () => ({ url: "http://localhost:1234/internal" }),
        } as any;
      }
      throw new Error("unexpected fetch");
    });
    // @ts-expect-error test shim
    globalThis.fetch = fetchSpy;

    const { storageGet } = await import("./storage");
    await expect(storageGet("uploads/file.csv")).rejects.toThrow(
      /external url/i
    );
  });
});
