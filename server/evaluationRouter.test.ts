import { describe, expect, it } from "vitest";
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

describe("Evaluation Router", () => {
  it("should calculate binary classification metrics correctly", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.evaluation.binaryMetrics({
      yTrue: [1, 0, 1, 1, 0],
      yPred: [1, 0, 1, 0, 0],
    });

    expect(result).toHaveProperty("accuracy");
    expect(result).toHaveProperty("precision");
    expect(result).toHaveProperty("recall");
    expect(result).toHaveProperty("f1Score");
  });

  it("should calculate multi-class metrics correctly", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.evaluation.multiClassMetrics({
      yTrue: [0, 1, 2, 0, 1, 2],
      yPred: [0, 1, 2, 0, 2, 1],
      numClasses: 3,
    });

    expect(result).toHaveProperty("accuracy");
    expect(result).toHaveProperty("precision");
    expect(result).toHaveProperty("recall");
    expect(result).toHaveProperty("f1Score");
  });

  it("should generate a valid confusion matrix", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.evaluation.confusionMatrix({
      yTrue: [1, 0, 1, 0],
      yPred: [1, 0, 0, 1],
      labels: ["Normal", "Anomaly"],
    });

    expect(result).toHaveProperty("matrix");
    expect(result).toHaveProperty("labels");
    expect(result.matrix).toHaveLength(2);
  });

  it("should calculate ROC curve parameters", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.evaluation.rocCurve({
      yTrue: [0, 0, 1, 1],
      yScore: [0.1, 0.4, 0.35, 0.8],
    });

    expect(result).toHaveProperty("fpr");
    expect(result).toHaveProperty("tpr");
    expect(result).toHaveProperty("auc");
  });

  it("should generate sample evaluation dataset data", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.evaluation.sampleData({
      dataset: "hai",
      numSamples: 50,
    });

    expect(result).toHaveProperty("yTrue");
    expect(result).toHaveProperty("yPred");
    expect(result.yTrue).toHaveLength(10); // 20% of 50 is 10
  });
});
