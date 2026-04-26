import { describe, expect, it } from "vitest";
import { buildModelTrainingAutoCompleteUpdate, classifyIngestedDatasetRecovery } from "./scheduledJobs";

describe("server/scheduledJobs task recovery helpers", () => {
  it("classifies stale ingestion without s3Key as fail", () => {
    const nowMs = Date.now();
    const action = classifyIngestedDatasetRecovery({
      status: "parsing",
      uploadedAt: new Date(nowMs - 60_000),
      parsedAt: null,
      s3Key: null,
      nowMs,
      staleMs: 30_000,
    });
    expect(action).toBe("fail");
  });

  it("classifies stale ingestion with s3Key as resume", () => {
    const nowMs = Date.now();
    const action = classifyIngestedDatasetRecovery({
      status: "uploading",
      uploadedAt: new Date(nowMs - 120_000),
      parsedAt: null,
      s3Key: "ingestion/key",
      nowMs,
      staleMs: 30_000,
    });
    expect(action).toBe("resume");
  });

  it("ignores non-stale ingestion", () => {
    const nowMs = Date.now();
    const action = classifyIngestedDatasetRecovery({
      status: "parsing",
      uploadedAt: new Date(nowMs - 10_000),
      parsedAt: null,
      s3Key: "ingestion/key",
      nowMs,
      staleMs: 30_000,
    });
    expect(action).toBe("none");
  });

  it("builds a completion update with a positive duration", () => {
    const nowMs = Date.now();
    const update = buildModelTrainingAutoCompleteUpdate({
      createdAt: new Date(nowMs - 5_000),
      nowMs,
    });
    expect(update.status).toBe("Completed");
    expect(update.trainingDuration).toBeGreaterThanOrEqual(1);
    expect(update.accuracy).toBeGreaterThan(0.9);
  });
});

