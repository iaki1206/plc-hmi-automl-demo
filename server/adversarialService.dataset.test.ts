import { describe, expect, it } from "vitest";
import { buildAdversarialDataFromDataset } from "./adversarialService";

describe("server/adversarialService buildAdversarialDataFromDataset", () => {
  it("throws on empty or mismatched input", () => {
    expect(() => buildAdversarialDataFromDataset([], [], 5, 2)).toThrow();
    expect(() => buildAdversarialDataFromDataset([[1]], [], 5, 2)).toThrow();
    expect(() => buildAdversarialDataFromDataset([], [0], 5, 2)).toThrow();
  });

  it("creates train/test splits with bounded sizes and deterministic selection", () => {
    const features = Array.from({ length: 20 }, (_, i) => [i, i * 2]);
    const labels = Array.from({ length: 20 }, (_, i) => (i % 3 === 0 ? 1 : 0));

    const a = buildAdversarialDataFromDataset(features, labels, 10, 5, 123);
    const b = buildAdversarialDataFromDataset(features, labels, 10, 5, 123);

    expect(a.X_train.length).toBeGreaterThan(0);
    expect(a.X_test.length).toBeGreaterThan(0);
    expect(a.X_train.length).toBeLessThanOrEqual(10);
    expect(a.X_test.length).toBeLessThanOrEqual(5);
    expect(a.X_train.length + a.X_test.length).toBeLessThanOrEqual(
      features.length
    );

    expect(a).toEqual(b);
  });

  it("never returns an empty train or test split when dataset has at least 2 rows", () => {
    const features = [
      [0, 0],
      [1, 1],
    ];
    const labels = [0, 1];

    const out = buildAdversarialDataFromDataset(features, labels, 500, 100, 42);
    expect(out.X_train.length).toBeGreaterThan(0);
    expect(out.X_test.length).toBeGreaterThan(0);
  });
});
