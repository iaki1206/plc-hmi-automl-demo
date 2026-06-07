/**
 * Adversarial Attacks Service
 * Pure TypeScript implementation of FGSM and PGD adversarial attacks
 * Eliminates Python dependency for reliable cross-environment execution
 * Production-grade adversarial robustness testing module
 */

export interface AdversarialRequest {
  X_train: number[][];
  y_train: number[];
  X_test: number[][];
  y_test: number[];
  attack_type: "fgsm" | "pgd";
  epsilon: number;
  alpha?: number; // PGD only
  num_iter?: number; // PGD only
}

export interface AdversarialResult {
  X_adv: number[][];
  perturbations: number[][];
  success_rate: number;
  baseline_accuracy: number;
  adversarial_accuracy: number;
  robustness_score: number;
  epsilon: number;
  attack_type: string;
  perturbation_metrics: {
    l2_mean: number;
    l2_std: number;
    l2_max: number;
    linf_mean: number;
    linf_std: number;
    linf_max: number;
  };
  alpha?: number;
  num_iter?: number;
}

// ─── Utility helpers ─────────────────────────────────────────────────────────

function dotProduct(a: number[], b: number[]): number {
  return a.reduce((sum, v, i) => sum + v * b[i], 0);
}

function vecAdd(a: number[], b: number[]): number[] {
  return a.map((v, i) => v + b[i]);
}

function vecSub(a: number[], b: number[]): number[] {
  return a.map((v, i) => v - b[i]);
}

function vecScale(a: number[], s: number): number[] {
  return a.map(v => v * s);
}

function sign(x: number): number {
  return x > 0 ? 1 : x < 0 ? -1 : 0;
}

function l2Norm(v: number[]): number {
  return Math.sqrt(v.reduce((s, x) => s + x * x, 0));
}

function linfNorm(v: number[]): number {
  return Math.max(...v.map(Math.abs));
}

function mean(arr: number[]): number {
  return arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr: number[]): number {
  const m = mean(arr);
  return Math.sqrt(mean(arr.map(x => (x - m) ** 2)));
}

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace<T>(arr: T[], rand: () => number) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function takeN<T>(arr: T[], n: number) {
  return arr.slice(0, Math.max(0, Math.min(n, arr.length)));
}

// ─── Simple logistic regression (binary) ─────────────────────────────────────

interface LogisticModel {
  weights: number[];
  bias: number;
  featureMean: number[];
  featureStd: number[];
}

function normalizeFeatures(
  X: number[][],
  featureMean?: number[],
  featureStd?: number[]
): {
  Xn: number[][];
  featureMean: number[];
  featureStd: number[];
} {
  const nFeatures = X[0].length;
  const fm =
    featureMean ??
    Array.from({ length: nFeatures }, (_, j) => mean(X.map(r => r[j])));
  const fs =
    featureStd ??
    Array.from({ length: nFeatures }, (_, j) => {
      const s = std(X.map(r => r[j]));
      return s === 0 ? 1 : s;
    });
  const Xn = X.map(row => row.map((v, j) => (v - fm[j]) / fs[j]));
  return { Xn, featureMean: fm, featureStd: fs };
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, z))));
}

function trainLogistic(
  X: number[][],
  y: number[],
  epochs = 200,
  lr = 0.1
): LogisticModel {
  const { Xn, featureMean, featureStd } = normalizeFeatures(X);
  const nFeatures = Xn[0].length;
  const weights = new Array(nFeatures).fill(0);
  let bias = 0;

  for (let e = 0; e < epochs; e++) {
    for (let i = 0; i < Xn.length; i++) {
      const pred = sigmoid(dotProduct(Xn[i], weights) + bias);
      const err = pred - y[i];
      for (let j = 0; j < nFeatures; j++) {
        weights[j] -= lr * err * Xn[i][j];
      }
      bias -= lr * err;
    }
  }
  return { weights, bias, featureMean, featureStd };
}

function predictLogistic(
  model: LogisticModel,
  x: number[]
): { prob: number; label: number } {
  const xn = x.map((v, j) => (v - model.featureMean[j]) / model.featureStd[j]);
  const prob = sigmoid(dotProduct(xn, model.weights) + model.bias);
  return { prob, label: prob >= 0.5 ? 1 : 0 };
}

/** Gradient of loss w.r.t. raw (un-normalised) input x */
function gradientWrtInput(
  model: LogisticModel,
  x: number[],
  yTrue: number
): number[] {
  const xn = x.map((v, j) => (v - model.featureMean[j]) / model.featureStd[j]);
  const prob = sigmoid(dotProduct(xn, model.weights) + model.bias);
  const err = prob - yTrue;
  // d_loss/d_x[j] = err * w[j] / featureStd[j]
  return model.weights.map((w, j) => (err * w) / model.featureStd[j]);
}

// ─── FGSM attack ─────────────────────────────────────────────────────────────

function fgsmAttack(
  model: LogisticModel,
  x: number[],
  yTrue: number,
  epsilon: number
): number[] {
  const grad = gradientWrtInput(model, x, yTrue);
  return x.map((v, j) => v + epsilon * sign(grad[j]));
}

// ─── PGD attack ──────────────────────────────────────────────────────────────

function pgdAttack(
  model: LogisticModel,
  x: number[],
  yTrue: number,
  epsilon: number,
  alpha: number,
  numIter: number
): number[] {
  let xAdv = [...x];
  for (let i = 0; i < numIter; i++) {
    const grad = gradientWrtInput(model, xAdv, yTrue);
    xAdv = xAdv.map((v, j) => {
      const perturbed = v + alpha * sign(grad[j]);
      // Project back into epsilon-ball around original x
      return x[j] + Math.max(-epsilon, Math.min(epsilon, perturbed - x[j]));
    });
  }
  return xAdv;
}

// ─── Main service function ────────────────────────────────────────────────────

/**
 * Generate adversarial examples using FGSM or PGD (pure TypeScript)
 */
export async function generateAdversarialExamples(
  request: AdversarialRequest
): Promise<AdversarialResult> {
  const { X_train, y_train, X_test, y_test, attack_type, epsilon } = request;
  const alpha = request.alpha ?? 0.01;
  const numIter = request.num_iter ?? 10;

  // Train a simple logistic regression model on the provided data
  const model = trainLogistic(X_train, y_train, 300, 0.05);

  // Evaluate baseline accuracy on clean test data
  let baselineCorrect = 0;
  for (let i = 0; i < X_test.length; i++) {
    const { label } = predictLogistic(model, X_test[i]);
    if (label === y_test[i]) baselineCorrect++;
  }
  const baselineAccuracy =
    X_test.length > 0 ? baselineCorrect / X_test.length : 0;

  // Generate adversarial examples
  const X_adv: number[][] = [];
  const perturbations: number[][] = [];
  let adversarialCorrect = 0;
  let successCount = 0;

  for (let i = 0; i < X_test.length; i++) {
    const x = X_test[i];
    const yTrue = y_test[i];

    const xAdv =
      attack_type === "pgd"
        ? pgdAttack(model, x, yTrue, epsilon, alpha, numIter)
        : fgsmAttack(model, x, yTrue, epsilon);

    X_adv.push(xAdv);
    const perturbation = vecSub(xAdv, x);
    perturbations.push(perturbation);

    const { label: advLabel } = predictLogistic(model, xAdv);
    if (advLabel === yTrue) adversarialCorrect++;
    // Attack succeeds when prediction changes
    const { label: cleanLabel } = predictLogistic(model, x);
    if (advLabel !== cleanLabel) successCount++;
  }

  const adversarialAccuracy =
    X_test.length > 0 ? adversarialCorrect / X_test.length : 0;
  const successRate = X_test.length > 0 ? successCount / X_test.length : 0;
  const robustnessScore =
    baselineAccuracy > 0 ? adversarialAccuracy / baselineAccuracy : 0;

  // Compute perturbation metrics
  const l2Norms = perturbations.map(l2Norm);
  const linfNorms = perturbations.map(linfNorm);

  const perturbationMetrics = {
    l2_mean: mean(l2Norms),
    l2_std: std(l2Norms),
    l2_max: Math.max(...l2Norms, 0),
    linf_mean: mean(linfNorms),
    linf_std: std(linfNorms),
    linf_max: Math.max(...linfNorms, 0),
  };

  return {
    X_adv,
    perturbations,
    success_rate: successRate,
    baseline_accuracy: baselineAccuracy,
    adversarial_accuracy: adversarialAccuracy,
    robustness_score: robustnessScore,
    epsilon,
    attack_type: attack_type.toUpperCase(),
    perturbation_metrics: perturbationMetrics,
    ...(attack_type === "pgd" ? { alpha, num_iter: numIter } : {}),
  };
}

/**
 * Generate sample data for adversarial robustness testing
 * Features are modelled on SWaT dataset physical sensor/actuator readings
 * mapped through TRK25 protocol-agnostic feature extraction
 */
export function generateSampleAdversarialData(
  numTrain: number = 500,
  numTest: number = 100
) {
  const X_train: number[][] = [];
  const y_train: number[] = [];
  const X_test: number[][] = [];
  const y_test: number[] = [];

  // SWaT-inspired feature ranges (TRK25 mapped from physical sensors)
  // Normal ranges derived from SWaT dataset statistics (Mathur & Tippenhauer, 2016)
  const makeFeatures = (isAnomaly: boolean): number[] => [
    // TRK25 Temporal features (from SWaT sensor time-series)
    isAnomaly ? Math.random() * 0.8 + 0.2 : Math.random() * 0.15 + 0.01, // payload_entropy (LIT101 variance)
    isAnomaly ? Math.random() * 200 + 100 : Math.random() * 40 + 10, // pkt_rate (Modbus polling rate)
    isAnomaly ? Math.random() * 1000 + 500 : Math.random() * 200 + 50, // byte_rate (EtherNet/IP throughput)
    isAnomaly ? Math.random() * 100 + 50 : Math.random() * 20 + 5, // iat_mean (inter-arrival time ms)
    isAnomaly ? Math.random() * 80 + 20 : Math.random() * 10 + 1, // iat_std
    // TRK25 Statistical features (from SWaT sensor value distributions)
    isAnomaly ? Math.random() * 1500 + 500 : Math.random() * 600 + 200, // pkt_size_mean (sensor payload bytes)
    isAnomaly ? Math.random() * 500 + 200 : Math.random() * 100 + 20, // pkt_size_std
    isAnomaly ? Math.random() * 10 + 5 : Math.random() * 2 + 0.5, // tcp_flags_count (Modbus function codes)
    // TRK25 Volumetric features (from SWaT process flow rates)
    isAnomaly ? Math.random() * 30000 + 10000 : Math.random() * 8000 + 2000, // flow_volume (P1 tank level)
    isAnomaly ? Math.random() * 50 + 10 : Math.random() * 8 + 1, // conn_count (PLC connection count)
  ];

  for (let i = 0; i < numTrain; i++) {
    const isAnomaly = Math.random() > 0.53; // SWaT real attack ratio ~47%
    X_train.push(makeFeatures(isAnomaly));
    y_train.push(isAnomaly ? 1 : 0);
  }

  for (let i = 0; i < numTest; i++) {
    const isAnomaly = Math.random() > 0.53;
    X_test.push(makeFeatures(isAnomaly));
    y_test.push(isAnomaly ? 1 : 0);
  }

  return { X_train, y_train, X_test, y_test };
}

export function buildAdversarialDataFromDataset(
  features: number[][],
  labels: number[],
  numTrain: number = 500,
  numTest: number = 100,
  seed: number = 42
): {
  X_train: number[][];
  y_train: number[];
  X_test: number[][];
  y_test: number[];
} {
  if (!Array.isArray(features) || !Array.isArray(labels)) {
    throw new Error("Invalid dataset format");
  }
  if (
    features.length === 0 ||
    labels.length === 0 ||
    features.length !== labels.length
  ) {
    throw new Error("Dataset is empty or mismatched");
  }

  const indices0: number[] = [];
  const indices1: number[] = [];
  for (let i = 0; i < labels.length; i++) {
    const y = labels[i];
    if (y === 1) indices1.push(i);
    else indices0.push(i);
  }

  const rand = mulberry32(seed);
  shuffleInPlace(indices0, rand);
  shuffleInPlace(indices1, rand);

  const totalWanted = Math.max(
    2,
    Math.min(features.length, numTrain + numTest)
  );
  const ratio1 = indices1.length / labels.length;
  const wanted1 = Math.min(
    indices1.length,
    Math.max(0, Math.round(totalWanted * ratio1))
  );
  const wanted0 = Math.min(indices0.length, totalWanted - wanted1);

  const selected = [...takeN(indices1, wanted1), ...takeN(indices0, wanted0)];
  shuffleInPlace(selected, rand);

  const trainWanted = Math.max(1, Math.min(numTrain, selected.length - 1));
  const testWanted = Math.max(
    1,
    Math.min(numTest, selected.length - trainWanted)
  );

  const trainIdx = selected.slice(0, trainWanted);
  const testIdx = selected.slice(trainWanted, trainWanted + testWanted);

  const X_train = trainIdx.map(i => features[i] ?? []);
  const y_train = trainIdx.map(i => Number(labels[i] ?? 0));
  const X_test = testIdx.map(i => features[i] ?? []);
  const y_test = testIdx.map(i => Number(labels[i] ?? 0));

  return { X_train, y_train, X_test, y_test };
}

export default {
  generateAdversarialExamples,
  generateSampleAdversarialData,
  buildAdversarialDataFromDataset,
};
