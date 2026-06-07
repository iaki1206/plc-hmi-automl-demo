import { describe, expect, it, vi } from "vitest";

describe("transcribeAudio (security)", () => {
  it("blocks localhost/private audioUrl before fetching", async () => {
    vi.resetModules();
    process.env.BUILT_IN_FORGE_API_URL = "https://api.example.com/";
    process.env.BUILT_IN_FORGE_API_KEY = "test-key";

    const fetchSpy = vi.fn(async () => {
      throw new Error("network should not be called");
    });
    // @ts-expect-error test shim
    globalThis.fetch = fetchSpy;

    const { transcribeAudio } = await import("./voiceTranscription");
    const res = await transcribeAudio({
      audioUrl: "http://127.0.0.1:1234/audio.mp3",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(res).toMatchObject({ code: "SERVICE_ERROR" });
  });
});
