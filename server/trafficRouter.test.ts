import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the db operations to isolate tRPC router logic from database access
vi.mock("./db", () => {
  const mockLogs = [
    {
      id: 1,
      timestamp: new Date(),
      sourceIp: "192.168.1.50",
      destinationIp: "192.168.1.10",
      protocol: "Modbus TCP",
      packetSize: 64,
      isAnomaly: false,
      anomalyScore: 0.02,
    },
    {
      id: 2,
      timestamp: new Date(),
      sourceIp: "10.0.0.15",
      destinationIp: "192.168.1.10",
      protocol: "Modbus TCP",
      packetSize: 128,
      isAnomaly: true,
      anomalyScore: 0.88,
    },
  ];

  return {
    getRecentTrafficLogs: vi.fn().mockImplementation(async (limit?: number) => {
      return mockLogs.slice(0, limit ?? mockLogs.length);
    }),
    getAnomalousTraffic: vi.fn().mockImplementation(async (limit?: number) => {
      return mockLogs.filter((l) => l.isAnomaly).slice(0, limit ?? 1);
    }),
    createTrafficLog: vi.fn().mockImplementation(async (log: any) => {
      return { id: 99, ...log };
    }),
  };
});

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

describe("Traffic Router", () => {
  it("should fetch recent traffic logs", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.traffic.recent({ limit: 5 });
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].sourceIp).toBe("192.168.1.50");
  });

  it("should fetch anomalous traffic logs", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.traffic.anomalous({ limit: 5 });
    expect(Array.isArray(result)).toBe(true);
    expect(result.every((r) => r.isAnomaly)).toBe(true);
  });

  it("should create a traffic log entry successfully", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.traffic.create({
      timestamp: new Date(),
      sourceIp: "192.168.1.100",
      destinationIp: "192.168.1.10",
      protocol: "DNP3",
      packetSize: 50,
      isAnomaly: false,
    });

    expect(result).toEqual({ success: true });
  });
});
