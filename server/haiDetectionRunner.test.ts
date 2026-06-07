import { describe, expect, it, vi } from "vitest";

describe("haiDetectionRunner.runHAIDetection", () => {
  it("returns metrics and persists to experiment_runs", async () => {
    vi.resetModules();

    const readings = Array.from({ length: 240 }, (_, i) => {
      const isAttack = i % 20 === 0;
      return {
        timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
        p1Pressure: 1 + (i % 10) * 0.01,
        p1Temperature: 20 + (i % 7) * 0.1,
        p1FlowRate: 0.5 + (i % 5) * 0.02,
        p2Rpm: 900 + (i % 15) * 2,
        p2Vibration: 0.1 + (i % 6) * 0.01,
        p3Level: 2 + (i % 8) * 0.05,
        p3Flow: 0.8 + (i % 9) * 0.03,
        p4HilLoad: 10 + (i % 4) * 0.2,
        p4StLoad: 8 + (i % 3) * 0.3,
        isAttack: isAttack ? 1 : 0,
        attackP1: isAttack ? 1 : 0,
        attackP2: 0,
        attackP3: 0,
      };
    });

    const updateSpy = vi.fn();
    const setSpy = vi.fn().mockReturnValue({ where: updateSpy });
    const drizzleDb = {
      execute: vi.fn(async () => [readings]),
      update: vi.fn().mockReturnValue({ set: setSpy }),
    };

    vi.doMock("./db", () => ({
      getDb: vi.fn(async () => drizzleDb),
    }));

    vi.doMock("../drizzle/schema", () => ({
      experimentRuns: {
        id: "experiment_runs.id",
      },
    }));

    const { runHAIDetection } = await import("./haiDetectionRunner");
    const result = await runHAIDetection({ experimentRunId: 123 });

    expect(result.experimentRunId).toBe(123);
    expect(result.metrics).toHaveProperty("tp");
    expect(result.metrics).toHaveProperty("fp");
    expect(result.metrics).toHaveProperty("tn");
    expect(result.metrics).toHaveProperty("fn");
    expect(result.metrics).toHaveProperty("accuracy");
    expect(result.metrics).toHaveProperty("precision");
    expect(result.metrics).toHaveProperty("recall");
    expect(result.metrics).toHaveProperty("f1");
    expect(result.datasetInfo.totalReadings).toBe(240);

    expect(drizzleDb.execute).toHaveBeenCalled();
    expect(drizzleDb.update).toHaveBeenCalled();
    expect(setSpy).toHaveBeenCalled();
    expect(updateSpy).toHaveBeenCalled();
  });

  it("throws when database is unavailable", async () => {
    vi.resetModules();
    vi.doMock("./db", () => ({
      getDb: vi.fn(async () => null),
    }));

    const { runHAIDetection } = await import("./haiDetectionRunner");
    await expect(runHAIDetection({ experimentRunId: 1 })).rejects.toThrow(
      "Database not available"
    );
  });
});
