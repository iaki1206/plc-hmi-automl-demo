/**
 * LIME (Local Interpretable Model-agnostic Explanations) Service
 * Pure TypeScript implementation of LIME for tabular data.
 * Explains individual predictions by learning a local linear surrogate model
 * around the data point of interest.
 * for production-grade explainable AI and anomaly interpretation.
 */

export interface LIMERequest {
  X_train: number[][]; // Background data to determine feature distributions
  y_train: number[];
  x_explain: number[]; // The single packet/instance to explain
  feature_names: string[];
  num_samples?: number; // How many neighborhood samples to generate
}

export interface LIMEResult {
  base_value: number; // Intercept of the local linear model
  local_prediction: number; // Prediction of the local linear model
  original_prediction: number; // Prediction of the complex model
  feature_contributions: Array<{
    name: string;
    weight: number; // The learned coefficient * feature value diff
    original_value: number;
    scaled_value: number;
  }>;
  explanation: string;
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

// ─── Complex Model (Logistic Regression) ─────────────────────────────────────

interface LogisticModel {
  weights: number[];
  bias: number;
  featureMean: number[];
  featureStd: number[];
}

function trainLogistic(
  X: number[][],
  y: number[],
  epochs = 300,
  lr = 0.05
): LogisticModel {
  const nF = X[0].length;
  const featureMean = Array.from({ length: nF }, (_, j) =>
    mean(X.map(r => r[j]))
  );
  const featureStd = Array.from({ length: nF }, (_, j) => {
    const s = std(X.map(r => r[j]));
    return s === 0 ? 1 : s;
  });

  const Xn = X.map(row =>
    row.map((v, j) => (v - featureMean[j]) / featureStd[j])
  );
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

// ─── Ridge Regression (Local Surrogate Model) ────────────────────────────────

function trainRidgeRegression(
  X: number[][],
  y: number[],
  weights: number[],
  lambda: number = 0.1
): { coefs: number[]; intercept: number } {
  // A simplified gradient descent for weighted Ridge Regression
  const nF = X[0].length;
  const coefs = new Array(nF).fill(0);
  let intercept = 0;
  const lr = 0.01;
  const epochs = 100;

  for (let e = 0; e < epochs; e++) {
    for (let i = 0; i < X.length; i++) {
      const pred = dotProduct(X[i], coefs) + intercept;
      const err = (pred - y[i]) * weights[i]; // Weighted error

      for (let j = 0; j < nF; j++) {
        coefs[j] -= lr * (err * X[i][j] + lambda * coefs[j]); // L2 regularization
      }
      intercept -= lr * err;
    }
  }

  return { coefs, intercept };
}

// ─── Main LIME Implementation ────────────────────────────────────────────────

function boxMullerTransform(): number {
  const u1 = Math.random();
  const u2 = Math.random();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

export async function explainLIME(request: LIMERequest): Promise<LIMEResult> {
  const { X_train, y_train, x_explain, feature_names } = request;
  const num_samples = request.num_samples ?? 500;
  const nF = x_explain.length;

  // 1. Train the complex model (using our Logistic surrogate of the actual system)
  const complexModel = trainLogistic(X_train, y_train);
  const original_prediction = predictProb(complexModel, x_explain);

  // Determine feature bounds and stats for perturbation
  const featureStd = complexModel.featureStd;

  // 2. Generate neighborhood (perturbations around x_explain)
  const neighborhoodX: number[][] = [];
  const distances: number[] = [];

  for (let i = 0; i < num_samples; i++) {
    // Perturb the original instance using Gaussian noise scaled by training std
    const perturbed = x_explain.map((val, j) => {
      // Add noise relative to the feature's standard deviation
      const noise = boxMullerTransform() * featureStd[j] * 0.5;
      return val + noise;
    });

    neighborhoodX.push(perturbed);

    // Calculate distance (L2 norm of scaled features)
    const dist = Math.sqrt(
      perturbed.reduce(
        (sum, val, j) =>
          sum + Math.pow((val - x_explain[j]) / featureStd[j], 2),
        0
      )
    );
    distances.push(dist);
  }

  // Add original instance to the neighborhood
  neighborhoodX.push([...x_explain]);
  distances.push(0);

  // 3. Get complex model predictions for the neighborhood
  const neighborhoodY = neighborhoodX.map(x => predictProb(complexModel, x));

  // 4. Calculate weights based on distance (Exponential kernel)
  const kernelWidth = Math.sqrt(nF) * 0.75;
  const weights = distances.map(d =>
    Math.exp(-(d * d) / (kernelWidth * kernelWidth))
  );

  // 5. Train local linear surrogate model (Ridge Regression)
  // We center the neighborhood X around x_explain for the surrogate model
  // so that the intercept represents the prediction at x_explain
  const centeredX = neighborhoodX.map(x =>
    x.map((val, j) => val - x_explain[j])
  );
  const surrogate = trainRidgeRegression(
    centeredX,
    neighborhoodY,
    weights,
    0.1
  );

  // Calculate feature contributions for the specific instance
  // Since centeredX is 0 for the original instance, the local prediction is exactly the intercept
  const local_prediction = surrogate.intercept;

  // The actual contributions are the coefficients, but we want to show their magnitude
  // relative to the scaled features to make sense of them
  const feature_contributions = feature_names
    .map((name, i) => {
      // The weight here represents how much changing the feature by 1 unit changes the probability
      // We scale it by the feature's std dev to make it comparable across features
      const weight = surrogate.coefs[i] * featureStd[i];
      return {
        name,
        weight,
        original_value: x_explain[i],
        scaled_value:
          (x_explain[i] - complexModel.featureMean[i]) / featureStd[i],
      };
    })
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight)); // Sort by absolute importance

  // 6. Generate natural language explanation
  const topFactors = feature_contributions.slice(0, 3);
  const isAnomaly = original_prediction >= 0.5;
  let explanation = `This packet is classified as ${isAnomaly ? "ANOMALOUS" : "NORMAL"} (Score: ${(original_prediction * 100).toFixed(1)}%).\n\n`;
  explanation += `LIME Local Surrogate Analysis:\n`;

  topFactors.forEach(f => {
    const direction = f.weight > 0 ? "increases" : "decreases";
    const magnitude = Math.abs(f.weight) > 0.1 ? "strongly" : "slightly";
    explanation += `• The value of ${f.name} (${f.original_value.toFixed(2)}) ${magnitude} ${direction} the anomaly score.\n`;
  });

  return {
    base_value: mean(neighborhoodY), // Global average in neighborhood
    local_prediction,
    original_prediction,
    feature_contributions,
    explanation,
  };
}

export default { explainLIME };
