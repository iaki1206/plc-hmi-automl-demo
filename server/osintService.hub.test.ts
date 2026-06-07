import { describe, expect, it, vi } from "vitest";

describe("fetchThreatIntelFromHub", () => {
  it("normalizes common payload shapes into InsertThreatIntelligence items", async () => {
    vi.resetModules();

    const fetchSpy = vi.fn(async (input: any, init?: any) => {
      expect(String(input)).toBe(
        "https://hub.example.com/api/osint/threat-intel"
      );
      expect(init?.headers?.authorization).toBe("Bearer test-key");
      return new Response(
        JSON.stringify({
          items: [
            {
              source: "CISA",
              title: "ICSA-1",
              description: "Desc",
              cveId: "CVE-2026-0001",
              severity: "critical",
              publishedAt: "2026-04-24T00:00:00.000Z",
              url: "https://example.com/a",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
    // @ts-expect-error test shim
    globalThis.fetch = fetchSpy;

    const { fetchThreatIntelFromHub } = await import("./osintService");
    const result = await fetchThreatIntelFromHub({
      baseUrl: "https://hub.example.com",
      apiKey: "test-key",
    });

    expect(result).toHaveLength(1);
    expect(result[0].source).toBe("CISA");
    expect(result[0].title).toBe("ICSA-1");
    expect(result[0].cveId).toBe("CVE-2026-0001");
    expect(result[0].severity).toBe("Critical");
    expect(result[0].url).toBe("https://example.com/a");
    expect(result[0].publishedAt instanceof Date).toBe(true);
  });

  it("tries multiple endpoints until one succeeds", async () => {
    vi.resetModules();

    const fetchSpy = vi.fn(async (input: any) => {
      const url = String(input);
      if (url.endsWith("/api/osint/threat-intel")) {
        return new Response("nope", { status: 404 });
      }
      if (url.endsWith("/api/osint/feed")) {
        return new Response(
          JSON.stringify([
            { title: "X", description: "Y", publishedAt: 1_777_000_000_000 },
          ]),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          }
        );
      }
      return new Response("nope", { status: 404 });
    });
    // @ts-expect-error test shim
    globalThis.fetch = fetchSpy;

    const { fetchThreatIntelFromHub } = await import("./osintService");
    const result = await fetchThreatIntelFromHub({
      baseUrl: "https://hub.example.com",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("X");
    expect(result[0].description).toBe("Y");
  });
});
