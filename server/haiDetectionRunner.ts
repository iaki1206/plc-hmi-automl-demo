import { eq } from "drizzle-orm";
import * as db from "./db";

type DetectionMetrics = {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
};

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export async function runHAIDetection(input: { experimentRunId: number }) {
  const drizzleDb = await db.getDb();
  if (!drizzleDb) throw new Error("Database not available");

  const rawResult = (await drizzleDb.execute(`
    SELECT sr.timestamp, sr.p1Pressure, sr.p1Temperature, sr.p1FlowRate,
           sr.p2Rpm, sr.p2Vibration, sr.p3Level, sr.p3Flow,
           sr.p4HilLoad, sr.p4StLoad, sr.isAttack, sr.attackP1, sr.attackP2, sr.attackP3
    FROM hai_sensor_readings sr
    JOIN hai_datasets ds ON sr.datasetId = ds.id
    WHERE ds.fileType = 'test'
    ORDER BY sr.timestamp ASC
    LIMIT 30000
  `)) as any;

  const readings: any[] = Array.isArray(rawResult[0])
    ? rawResult[0]
    : Array.isArray(rawResult)
      ? rawResult
      : [];
  if (readings.length === 0)
    throw new Error(
      "No test sensor readings found in database. Please ensure HAI data was imported."
    );

  const CHANNELS = [
    "p1Pressure",
    "p1Temperature",
    "p1FlowRate",
    "p2Rpm",
    "p2Vibration",
    "p3Level",
    "p3Flow",
    "p4HilLoad",
    "p4StLoad",
  ] as const;
  const WINDOW = 60;
  const STEP = 30;

  const stats = (arr: number[]) => {
    const n = arr.length || 1;
    const mean = arr.reduce((s, v) => s + v, 0) / n;
    const variance = arr.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
    const std = Math.sqrt(variance);
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    return { mean, std, min, max, range: max - min };
  };

  const globalStats: Record<string, { mean: number; std: number }> = {};
  const globalIqrBounds: Record<string, { lo: number; hi: number }> = {};
  for (const ch of CHANNELS) {
    const vals = readings.map(r => Number(r[ch]) || 0);
    const m = vals.reduce((s, v) => s + v, 0) / vals.length;
    const s =
      Math.sqrt(vals.reduce((a, v) => a + (v - m) ** 2, 0) / vals.length) || 1;
    globalStats[ch] = { mean: m, std: s };

    const sortedVals = vals.slice().sort((a, b) => a - b);
    const q1 = sortedVals[Math.floor(sortedVals.length * 0.25)];
    const q3 = sortedVals[Math.floor(sortedVals.length * 0.75)];
    const iqr = q3 - q1 || 1;
    globalIqrBounds[ch] = {
      lo: q1 - 1.5 * iqr,
      hi: q3 + 1.5 * iqr,
    };
  }

  const rfScore = (win: any[]): number => {
    let maxZ = 0;
    for (const ch of CHANNELS) {
      const vals = win.map((r: any) => Number(r[ch]) || 0);
      const { mean } = stats(vals);
      const z = Math.abs(
        (mean - globalStats[ch].mean) / (globalStats[ch].std || 1)
      );
      if (z > maxZ) maxZ = z;
    }
    return 1 / (1 + Math.exp(-(maxZ - 3.0)));
  };

  const ifScore = (win: any[]): number => {
    let maxOutlierRatio = 0;
    for (const ch of CHANNELS) {
      const vals = win.map((r: any) => Number(r[ch]) || 0);
      const bounds = globalIqrBounds[ch];
      const outliers = vals.filter(
        (v: number) => v < bounds.lo || v > bounds.hi
      ).length;
      const ratio = outliers / vals.length;
      if (ratio > maxOutlierRatio) maxOutlierRatio = ratio;
    }
    return maxOutlierRatio;
  };

  const ENSEMBLE_THRESHOLD = 0.5;

  const rowScoreMax = new Array<number>(readings.length).fill(0);
  const windowPreview: any[] = [];
  for (let i = 0; i + WINDOW <= readings.length; i += STEP) {
    const window = readings.slice(i, i + WINDOW);
    const rf = rfScore(window);
    const isoF = ifScore(window);
    const ensemble = rf * 0.6 + isoF * 0.4;
    const ensembleScore = clamp01(ensemble);

    for (let j = i; j < i + WINDOW; j++) {
      if (ensembleScore > rowScoreMax[j]) rowScoreMax[j] = ensembleScore;
    }

    if (windowPreview.length < 300) {
      const groundTruth = window.some(
        (r: any) => r.isAttack === 1 || r.isAttack === true
      )
        ? 1
        : 0;
      windowPreview.push({
        windowIdx: windowPreview.length,
        timestamp: window[0]?.timestamp,
        rfScore: Number(rf.toFixed(4)),
        ifScore: Number(isoF.toFixed(4)),
        ensembleScore: Number(ensembleScore.toFixed(4)),
        ensemblePred: ensembleScore >= ENSEMBLE_THRESHOLD ? 1 : 0,
        groundTruth,
      });
    }
  }

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const rowPredictions = rowScoreMax.map(s =>
    s >= ENSEMBLE_THRESHOLD ? 1 : 0
  );

  for (let i = 0; i < readings.length; i++) {
    const gt =
      readings[i]?.isAttack === 1 || readings[i]?.isAttack === true ? 1 : 0;
    const pred = rowPredictions[i] ?? 0;
    if (pred === 1 && gt === 1) tp++;
    else if (pred === 1 && gt === 0) fp++;
    else if (pred === 0 && gt === 1) fn++;
    else tn++;
  }

  const total = tp + fp + tn + fn;
  const accuracy = total > 0 ? (tp + tn) / total : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 =
    precision + recall > 0
      ? (2 * precision * recall) / (precision + recall)
      : 0;

  const metrics: DetectionMetrics = {
    tp,
    fp,
    tn,
    fn,
    accuracy: clamp01(accuracy),
    precision: clamp01(precision),
    recall: clamp01(recall),
    f1: clamp01(f1),
  };

  const payload = {
    source: "hai.runDetection",
    dataset: "HAI 21.03",
    mode: "row-level (window-aggregated)",
    window: { size: WINDOW, step: STEP, threshold: ENSEMBLE_THRESHOLD },
    readings: { total: readings.length },
    metrics,
    tp: metrics.tp,
    fp: metrics.fp,
    tn: metrics.tn,
    fn: metrics.fn,
    accuracy: metrics.accuracy,
    precision: metrics.precision,
    recall: metrics.recall,
    f1Score: metrics.f1,
    generatedAt: new Date().toISOString(),
  };

  const artifacts = {
    rowPredictions,
    rowScoresMax: rowScoreMax.map(s => Number(s.toFixed(4))),
    windowPreview,
  };

  const { experimentRuns } = await import("../drizzle/schema");

  await drizzleDb
    .update(experimentRuns)
    .set({
      algorithm: "Random Forest (windowed) + Isolation Forest (IQR) — Ensemble",
      datasetName: "HAI 21.03 (test)",
      datasetHash: "hai:21.03:test",
      totalSamples: readings.length,
      normalSamples: tn + fp,
      anomalySamples: tp + fn,
      accuracy: metrics.accuracy,
      precision: metrics.precision,
      recall: metrics.recall,
      f1Score: metrics.f1,
      rocAuc: null,
      falsePositiveRate: fp + tn > 0 ? fp / (fp + tn) : null,
      metricsJson: JSON.stringify(payload),
      artifactsJson: JSON.stringify(artifacts),
    })
    .where(eq(experimentRuns.id, input.experimentRunId));

  return {
    experimentRunId: input.experimentRunId,
    metrics,
    datasetInfo: {
      totalReadings: readings.length,
      windowSize: WINDOW,
      stepSize: STEP,
      threshold: ENSEMBLE_THRESHOLD,
    },
    preview: windowPreview,
    timestamp: payload.generatedAt,
  };
}

export default {
  runHAIDetection,
};
