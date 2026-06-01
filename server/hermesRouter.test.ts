import { describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createMockContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "sample-user",
      email: "sample@example.com",
      name: "Sample User",
      loginMethod: "neoflame",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      auditPin: null,
    },
    req: {
      protocol: "https",
      headers: {},
    } as any,
    res: {
      clearCookie: () => {},
    } as any,
  };
}

describe("Hermes Router", () => {
  beforeAll(() => {
    // Mock global fetch for Ollama connectivity
    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      })
    );
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("should retrieve status with Ollama active mocked", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.hermes.status();
    expect(result).toHaveProperty("isOllamaActive");
    expect(result).toHaveProperty("decisionsCount");
    expect(result.lastDecision.tool).toBe("anomaly_detection");
  });

  it("should query system state inspector tree", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.hermes.getSystemState();
    expect(result).toHaveProperty("agentStatus");
    expect(result).toHaveProperty("sensors");
  });

  it("should list available agent skills", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.hermes.getSkills();
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].id).toBe("anomaly_detection");
  });

  it("should process chat mutation and return assistant response", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    // Timeout of chat is 1500ms, Vitest default timeout is 5000ms.
    const result = await caller.hermes.chat({ message: "isolate system" });
    expect(result.role).toBe("assistant");
    expect(result.content).toContain("Executing isolation sequence");
    expect(result.reasoning).toContain("User requested isolation");
    expect(result.toolsUsed).toContain("CALL isolate_port(502)");
  });
});
