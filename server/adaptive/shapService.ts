/**
 * SHAP Service — Pure TypeScript Implementation
 * Approximates SHAP (SHapley Additive exPlanations) feature importance
 * using permutation-based feature importance on a logistic regression model.
 * Eliminates Python dependency for reliable cross-environment execution.
 * for production-grade explainable AI and anomaly interpretation.
 *
 * Reference: Lundberg & Lee (2017) NeurIPS — "A Unified Approach to
 * Interpreting Model Predictions"
 */

export interface SHAPRequest {
  X_train: number[][];
  y_train: number[];
  X_explain: number[][];
  feature_names: string[];
}

export interface SHAPResult {
  shap_values: number[][];
  base_value: number;
  feature_importance: Record<string, number>;
  top_features: Array<{
    name: string;
    importance: number;
    rank: number;
  }>;
  explanations: string[];
}

// ─── Utility helpers ─────────────────────────────────────────────────────────

function mean(arr: number[]): number {
  return arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr: number[]): number {
  const m = mean(arr);
  return Math.sqrt(mean(arr.map(x => (x - m) ** 2)));
}

function dotProduct(a: number[], b: number[]): number {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, z))));
}

// ─── Logistic regression (same as adversarialService) ────────────────────────

interface LogisticModel {
  weights: number[];
  bias: number;
  featureMean: number[];
  featureStd: number[];
}

function normalizeFeatures(
  X: number[][],
  fm?: number[],
  fs?: number[]
): {
  Xn: number[][];
  featureMean: number[];
  featureStd: number[];
} {
  const nF = X[0].length;
  const featureMean =
    fm ?? Array.from({ length: nF }, (_, j) => mean(X.map(r => r[j])));
  const featureStd =
    fs ??
    Array.from({ length: nF }, (_, j) => {
      const s = std(X.map(r => r[j]));
      return s === 0 ? 1 : s;
    });
  const Xn = X.map(row =>
    row.map((v, j) => (v - featureMean[j]) / featureStd[j])
  );
  return { Xn, featureMean, featureStd };
}

function trainLogistic(
  X: number[][],
  y: number[],
  epochs = 300,
  lr = 0.05
): LogisticModel {
  const { Xn, featureMean, featureStd } = normalizeFeatures(X);
  const nF = Xn[0].length;
  const weights = new Array(nF).fill(0);
  let bias = 0;
  for (let e = 0; e < epochs; e++) {
    for (let i = 0; i < Xn.length; i++) {
      const pred = sigmoid(dotProduct(Xn[i], weights) + bias);
      const err = pred - y[i];
      for (let j = 0; j < nF; j++) weights[j] -= lr * err * Xn[i][j];
      bias -= lr * err;
    }
  }
  return { weights, bias, featureMean, featureStd };
}

function predictProb(model: LogisticModel, x: number[]): number {
  const xn = x.map((v, j) => (v - model.featureMean[j]) / model.featureStd[j]);
  return sigmoid(dotProduct(xn, model.weights) + model.bias);
}

// ─── Permutation-based SHAP approximation ────────────────────────────────────
// For each sample to explain, we estimate the marginal contribution of each
// feature by comparing predictions with and without that feature (replaced by
// its mean across the training set).  This is a simplified but effective
// approximation of Shapley values.

function approximateSHAP(
  model: LogisticModel,
  x: number[],
  featureMeans: number[]
): number[] {
  const baseProb = predictProb(model, featureMeans); // prediction with all features at mean
  return x.map((_, j) => {
    const withFeature = [...featureMeans];
    withFeature[j] = x[j];
    return predictProb(model, withFeature) - baseProb;
  });
}

// ─── Natural language explanation generator ──────────────────────────────────

function generateExplanation(
  shapVals: number[],
  featureNames: string[],
  prob: number,
  sampleIdx: number
): string {
  const isAnomaly = prob >= 0.5;
  const label = isAnomaly ? "ANOMALY" : "NORMAL";
  const confidence = (Math.max(prob, 1 - prob) * 100).toFixed(1);

  // Sort features by |shap| descending
  const ranked = shapVals
    .map((v, i) => ({ name: featureNames[i], shap: v }))
    .sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap))
    .slice(0, 3);

  const topLines = ranked
    .map(f => {
      const dir =
        f.shap > 0
          ? "↑ increases anomaly probability"
          : "↓ decreases anomaly probability";
      return `  • ${f.name}: SHAP=${f.shap.toFixed(4)} (${dir})`;
    })
    .join("\n");

  return (
    `[${label}] Sample ${sampleIdx + 1} — Confidence: ${confidence}%\n` +
    `Top contributing features:\n${topLines}`
  );
}

// ─── Main service function ────────────────────────────────────────────────────

/**
 * Calculate SHAP values using permutation-based approximation (pure TypeScript)
 */
export async function calculateSHAPValues(
  request: SHAPRequest
): Promise<SHAPResult> {
  const { X_train, y_train, X_explain, feature_names } = request;

  // Train logistic regression model
  const model = trainLogistic(X_train, y_train, 300, 0.05);

  // Compute training-set feature means (used as baseline)
  const nF = X_train[0].length;
  const featureMeans = Array.from({ length: nF }, (_, j) =>
    mean(X_train.map(r => r[j]))
  );

  // Base value: model output at feature means
  const base_value = predictProb(model, featureMeans);

  // Compute SHAP values for each sample to explain
  const shap_values: number[][] = [];
  const explanations: string[] = [];

  for (let i = 0; i < X_explain.length; i++) {
    const shapVals = approximateSHAP(model, X_explain[i], featureMeans);
    shap_values.push(shapVals);
    const prob = predictProb(model, X_explain[i]);
    explanations.push(generateExplanation(shapVals, feature_names, prob, i));
  }

  // Global feature importance: mean |SHAP| across all explained samples
  const feature_importance: Record<string, number> = {};
  for (let j = 0; j < nF; j++) {
    const name = feature_names[j] ?? `Feature ${j}`;
    feature_importance[name] = mean(shap_values.map(sv => Math.abs(sv[j])));
  }

  // Rank features by importance
  const top_features = Object.entries(feature_importance)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([name, importance], idx) => ({ name, importance, rank: idx + 1 }));

  return {
    shap_values,
    base_value,
    feature_importance,
    top_features,
    explanations,
  };
}

/**
 * Generate sample TRK25 feature data for SHAP demonstration
 * Uses SWaT-realistic baseline values for all 25 features.
 * Normal: SWaT steady-state; Anomaly: SWaT attack-period distributions.
 */
export function generateSampleTRK25Data(numSamples: number = 500) {
  const X_train: number[][] = [];
  const y_train: number[] = [];

  // [normal_mean, normal_std, anomaly_mean, anomaly_std] for each of 25 TRK25 features
  const featureParams = [
    // Temporal
    [12.4, 2.1, 45.0, 15.0], // F1 Inter-Arrival Time Mean (ms)
    [3.2, 0.8, 18.0, 6.0], // F2 Inter-Arrival Time Std (ms)
    [0.41, 0.15, 1.8, 0.6], // F3 Inter-Arrival Time Skew
    [48.3, 8.0, 180.0, 40.0], // F4 Packet Rate (pkt/s)
    [3.0, 1.0, 12.0, 4.0], // F5 Burst Count
    // Volumetric
    [62.0, 8.0, 124.0, 30.0], // F6 Payload Size Mean (bytes)
    [8.7, 2.0, 31.0, 8.0], // F7 Payload Size Std (bytes)
    [2996, 400, 8500, 2000], // F8 Bytes Per Second (B/s)
    [3.82, 0.4, 6.9, 0.5], // F9 Payload Entropy (bits)
    [0.94, 0.05, 0.42, 0.15], // F10 Flow Volume Ratio
    // Relational
    [2.0, 0.5, 6.0, 2.0], // F11 Unique Src IPs
    [1.0, 0.3, 4.0, 1.5], // F12 Unique Dst IPs
    [4.1, 1.0, 0.8, 0.4], // F13 Connection Duration Mean (s)
    [1.02, 0.05, 0.41, 0.15], // F14 Request/Response Ratio
    [8.3, 1.5, 45.0, 12.0], // F15 Response Time Mean (ms)
    // Knowledge
    [47.0, 8.0, 120.0, 30.0], // F16 Function Code Freq (FC3 count)
    [12.0, 2.0, 0.5, 0.3], // F17 Control Command Freq (cmd/min)
    [0.8, 0.2, 8.4, 2.0], // F18 Actuator State Change (Δ/min)
    [4.0, 1.0, 18.0, 5.0], // F19 Register Address Range
    [0.03, 0.01, 4.1, 0.8], // F20 Protocol Deviation Score
    // Statistical
    [1.04, 0.07, 0.02, 0.02], // F21 Flow Rate Mean (m³/h)
    [0.07, 0.02, 0.01, 0.01], // F22 Flow Rate Std (m³/h)
    [0.12, 0.05, 4.87, 0.8], // F23 Anomaly Score Baseline
    [0.01, 0.005, 0.08, 0.03], // F24 Multicast/Broadcast Ratio
    [0.98, 0.03, 0.62, 0.1], // F25 Command Response Ratio
  ];

  for (let i = 0; i < numSamples; i++) {
    const isAnomaly = Math.random() > 0.65; // ~35% anomaly rate (SWaT attack period)
    const row = featureParams.map(([nm, ns, am, as_]) => {
      const [m, s] = isAnomaly ? [am, as_] : [nm, ns];
      // Box-Muller normal sample
      const u = Math.random(),
        v = Math.random();
      const z =
        Math.sqrt(-2 * Math.log(Math.max(u, 1e-10))) *
        Math.cos(2 * Math.PI * v);
      return Math.max(0, m + s * z);
    });
    X_train.push(row);
    y_train.push(isAnomaly ? 1 : 0);
  }

  return { X_train, y_train };
}

/**
 * Get TRK25 feature names — aligned with AutoML TRK25 feature definitions
 * Categories: T=Temporal, V=Volumetric, R=Relational, K=Knowledge, S=Statistical
 */
export function getTRK25FeatureNames(): string[] {
  return [
    // Temporal (T)
    "Inter-Arrival Time Mean",
    "Inter-Arrival Time Std",
    "Inter-Arrival Time Skew",
    "Packet Rate",
    "Burst Count",
    // Volumetric (V)
    "Payload Size Mean",
    "Payload Size Std",
    "Bytes Per Second",
    "Payload Entropy",
    "Flow Volume Ratio",
    // Relational (R)
    "Unique Src IPs",
    "Unique Dst IPs",
    "Connection Duration Mean",
    "Request/Response Ratio",
    "Response Time Mean",
    // Knowledge (K)
    "Function Code Freq",
    "Control Command Freq",
    "Actuator State Change",
    "Register Address Range",
    "Protocol Deviation Score",
    // Statistical (S)
    "Flow Rate Mean",
    "Flow Rate Std",
    "Anomaly Score Baseline",
    "Multicast/Broadcast Ratio",
    "Command Response Ratio",
  ];
}

export default {
  calculateSHAPValues,
  generateSampleTRK25Data,
  getTRK25FeatureNames,
};
