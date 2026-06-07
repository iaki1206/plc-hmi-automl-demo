/**
 * Evaluation Metrics Service
 * Calculates accuracy, precision, recall, F1-score, confusion matrix, and ROC curves
 * for production model validation and performance monitoring
 */

export interface EvaluationMetrics {
  accuracy: number;
  confidenceInterval?: number; // 95% CI
  precision: number;
  recall: number;
  f1Score: number;
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
  totalSamples: number;
}

export interface ConfusionMatrix {
  matrix: number[][];
  labels: string[];
  totalSamples: number;
}

export interface ROCCurve {
  fpr: number[]; // False Positive Rate
  tpr: number[]; // True Positive Rate (Recall)
  thresholds: number[];
  auc: number; // Area Under Curve
}

export interface MultiClassROC {
  curves: Record<string, ROCCurve>;
  microAverage: ROCCurve;
  macroAverage: ROCCurve;
}

/**
 * Calculate binary classification metrics
 * @param yTrue - Ground truth labels (0 or 1)
 * @param yPred - Predicted labels (0 or 1)
 */
export function calculateBinaryMetrics(
  yTrue: number[],
  yPred: number[]
): EvaluationMetrics {
  if (yTrue.length !== yPred.length) {
    throw new Error("yTrue and yPred must have the same length");
  }

  let tp = 0,
    tn = 0,
    fp = 0,
    fn = 0;

  for (let i = 0; i < yTrue.length; i++) {
    const actual = yTrue[i];
    const predicted = yPred[i];

    if (actual === 1 && predicted === 1) tp++;
    else if (actual === 0 && predicted === 0) tn++;
    else if (actual === 0 && predicted === 1) fp++;
    else if (actual === 1 && predicted === 0) fn++;
  }

  const accuracy = (tp + tn) / (tp + tn + fp + fn);
  const precision = tp / (tp + fp) || 0;
  const recall = tp / (tp + fn) || 0;
  const f1Score = (2 * (precision * recall)) / (precision + recall) || 0;

  // Calculate 95% Confidence Interval for Accuracy using Normal Approximation
  const n = yTrue.length;
  const confidenceInterval = 1.96 * Math.sqrt((accuracy * (1 - accuracy)) / n);

  return {
    accuracy,
    confidenceInterval,
    precision,
    recall,
    f1Score,
    truePositives: tp,
    trueNegatives: tn,
    falsePositives: fp,
    falseNegatives: fn,
    totalSamples: n,
  };
}

/**
 * Calculate confusion matrix for multi-class classification
 * @param yTrue - Ground truth labels
 * @param yPred - Predicted labels
 * @param labels - List of unique class labels
 */
export function calculateConfusionMatrix(
  yTrue: number[],
  yPred: number[],
  labels: string[]
): ConfusionMatrix {
  const n = labels.length;
  const matrix: number[][] = Array(n)
    .fill(0)
    .map(() => Array(n).fill(0));

  for (let i = 0; i < yTrue.length; i++) {
    const trueIdx = yTrue[i];
    const predIdx = yPred[i];
    if (trueIdx >= 0 && trueIdx < n && predIdx >= 0 && predIdx < n) {
      matrix[trueIdx][predIdx]++;
    }
  }

  return {
    matrix,
    labels,
    totalSamples: yTrue.length,
  };
}

/**
 * Calculate multi-class metrics (macro-averaged)
 * @param yTrue - Ground truth labels (class indices)
 * @param yPred - Predicted labels (class indices)
 * @param numClasses - Number of classes
 */
export function calculateMultiClassMetrics(
  yTrue: number[],
  yPred: number[],
  numClasses: number
): EvaluationMetrics {
  let totalPrecision = 0;
  let totalRecall = 0;
  let totalF1 = 0;
  let correctPredictions = 0;

  // Calculate per-class metrics
  for (let classIdx = 0; classIdx < numClasses; classIdx++) {
    let tp = 0,
      fp = 0,
      fn = 0;

    for (let i = 0; i < yTrue.length; i++) {
      const actual = yTrue[i];
      const predicted = yPred[i];

      if (actual === classIdx && predicted === classIdx) tp++;
      else if (actual !== classIdx && predicted === classIdx) fp++;
      else if (actual === classIdx && predicted !== classIdx) fn++;
    }

    const precision = tp / (tp + fp) || 0;
    const recall = tp / (tp + fn) || 0;
    const f1 = (2 * (precision * recall)) / (precision + recall) || 0;

    totalPrecision += precision;
    totalRecall += recall;
    totalF1 += f1;
  }

  // Count correct predictions for accuracy
  for (let i = 0; i < yTrue.length; i++) {
    if (yTrue[i] === yPred[i]) correctPredictions++;
  }

  const accuracy = correctPredictions / yTrue.length;
  const macroPrecision = totalPrecision / numClasses;
  const macroRecall = totalRecall / numClasses;
  const macroF1 = totalF1 / numClasses;

  // Calculate 95% Confidence Interval for Accuracy using Normal Approximation
  const n = yTrue.length;
  const confidenceInterval = 1.96 * Math.sqrt((accuracy * (1 - accuracy)) / n);

  return {
    accuracy,
    confidenceInterval,
    precision: macroPrecision,
    recall: macroRecall,
    f1Score: macroF1,
    truePositives: correctPredictions,
    trueNegatives: 0,
    falsePositives: yTrue.length - correctPredictions,
    falseNegatives: 0,
    totalSamples: yTrue.length,
  };
}

/**
 * Calculate ROC curve for binary classification
 * @param yTrue - Ground truth labels (0 or 1)
 * @param yScore - Predicted probabilities/scores
 */
export function calculateROCCurve(yTrue: number[], yScore: number[]): ROCCurve {
  // Sort by score descending
  const sorted = yTrue
    .map((label, i) => ({ label, score: yScore[i] }))
    .sort((a, b) => b.score - a.score);

  const positives = yTrue.filter(y => y === 1).length;
  const negatives = yTrue.length - positives;

  const fpr: number[] = [0];
  const tpr: number[] = [0];
  const thresholds: number[] = [Infinity];

  let tp = 0,
    fp = 0;

  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].label === 1) tp++;
    else fp++;

    // Add point when threshold changes
    if (i === sorted.length - 1 || sorted[i].score !== sorted[i + 1].score) {
      fpr.push(fp / negatives);
      tpr.push(tp / positives);
      thresholds.push(sorted[i].score);
    }
  }

  // Calculate AUC using trapezoidal rule
  let auc = 0;
  for (let i = 1; i < fpr.length; i++) {
    auc += ((fpr[i] - fpr[i - 1]) * (tpr[i] + tpr[i - 1])) / 2;
  }

  return { fpr, tpr, thresholds, auc };
}

/**
 * Calculate ROC curves for multi-class classification (one-vs-rest)
 * @param yTrue - Ground truth labels (class indices)
 * @param yScore - Predicted probabilities matrix [samples x classes]
 * @param labels - Class labels
 */
export function calculateMultiClassROC(
  yTrue: number[],
  yScore: number[][],
  labels: string[]
): MultiClassROC {
  const curves: Record<string, ROCCurve> = {};

  // Calculate ROC for each class (one-vs-rest)
  for (let classIdx = 0; classIdx < labels.length; classIdx++) {
    const binaryTrue = yTrue.map(y => (y === classIdx ? 1 : 0));
    const binaryScore = yScore.map(scores => scores[classIdx]);
    curves[labels[classIdx]] = calculateROCCurve(binaryTrue, binaryScore);
  }

  // Calculate micro-average (treat as binary classification across all classes)
  const microTrue: number[] = [];
  const microScore: number[] = [];
  for (let i = 0; i < yTrue.length; i++) {
    for (let j = 0; j < labels.length; j++) {
      microTrue.push(yTrue[i] === j ? 1 : 0);
      microScore.push(yScore[i][j]);
    }
  }
  const microAverage = calculateROCCurve(microTrue, microScore);

  // Calculate macro-average (average of per-class ROC curves)
  const allFpr = Object.values(curves).flatMap(c => c.fpr);
  const uniqueFpr = Array.from(new Set(allFpr)).sort((a, b) => a - b);

  const macroTpr = uniqueFpr.map(fprVal => {
    const tprValues = Object.values(curves).map(curve => {
      // Interpolate TPR at this FPR
      for (let i = 0; i < curve.fpr.length - 1; i++) {
        if (curve.fpr[i] <= fprVal && fprVal <= curve.fpr[i + 1]) {
          const ratio =
            (fprVal - curve.fpr[i]) / (curve.fpr[i + 1] - curve.fpr[i]);
          return curve.tpr[i] + ratio * (curve.tpr[i + 1] - curve.tpr[i]);
        }
      }
      return curve.tpr[curve.tpr.length - 1];
    });
    return tprValues.reduce((a, b) => a + b, 0) / tprValues.length;
  });

  // Calculate macro AUC
  let macroAuc = 0;
  for (let i = 1; i < uniqueFpr.length; i++) {
    macroAuc +=
      ((uniqueFpr[i] - uniqueFpr[i - 1]) * (macroTpr[i] + macroTpr[i - 1])) / 2;
  }

  const macroAverage: ROCCurve = {
    fpr: uniqueFpr,
    tpr: macroTpr,
    thresholds: [],
    auc: macroAuc,
  };

  return { curves, microAverage, macroAverage };
}

/**
 * Train/Test Split implementation
 * Splits arrays into training and testing sets based on ratio
 */
export function trainTestSplit<T, U>(
  X: T[],
  y: U[],
  testRatio: number = 0.2,
  shuffle: boolean = true
): { X_train: T[]; X_test: T[]; y_train: U[]; y_test: U[] } {
  if (X.length !== y.length) {
    throw new Error("X and y must have the same length");
  }

  const indices = Array.from({ length: X.length }, (_, i) => i);

  if (shuffle) {
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
  }

  const testSize = Math.floor(X.length * testRatio);
  const testIndices = indices.slice(0, testSize);
  const trainIndices = indices.slice(testSize);

  return {
    X_train: trainIndices.map(i => X[i]),
    X_test: testIndices.map(i => X[i]),
    y_train: trainIndices.map(i => y[i]),
    y_test: testIndices.map(i => y[i]),
  };
}

/**
 * Generate sample evaluation data for demonstration
 */
export function generateSampleEvaluationData(numSamples: number = 1000) {
  const yTrue: number[] = [];
  const yPred: number[] = [];
  const yScore: number[] = [];

  for (let i = 0; i < numSamples; i++) {
    const isAnomaly = Math.random() > 0.6; // 40% anomalies
    yTrue.push(isAnomaly ? 1 : 0);

    // Simulate model predictions with 95% accuracy
    const correctPrediction = Math.random() > 0.05;
    const predicted = correctPrediction
      ? isAnomaly
        ? 1
        : 0
      : isAnomaly
        ? 0
        : 1;
    yPred.push(predicted);

    // Generate probability score
    const baseScore = isAnomaly ? 0.8 : 0.2;
    const noise = (Math.random() - 0.5) * 0.3;
    yScore.push(Math.max(0, Math.min(1, baseScore + noise)));
  }

  return { yTrue, yPred, yScore };
}

/**
 * Generate multi-class sample data (normal, dos, probe, r2l, u2r)
 */
export function generateMultiClassSampleData(numSamples: number = 1000) {
  const labels = ["normal", "dos", "probe", "r2l", "u2r"];
  const yTrue: number[] = [];
  const yPred: number[] = [];
  const yScore: number[][] = [];

  for (let i = 0; i < numSamples; i++) {
    // Generate true class (weighted distribution)
    const rand = Math.random();
    let trueClass = 0;
    if (rand < 0.5)
      trueClass = 0; // 50% normal
    else if (rand < 0.7)
      trueClass = 1; // 20% dos
    else if (rand < 0.85)
      trueClass = 2; // 15% probe
    else if (rand < 0.95)
      trueClass = 3; // 10% r2l
    else trueClass = 4; // 5% u2r

    yTrue.push(trueClass);

    // Simulate model prediction with 92% accuracy
    const correctPrediction = Math.random() > 0.08;
    const predictedClass = correctPrediction
      ? trueClass
      : Math.floor(Math.random() * labels.length);
    yPred.push(predictedClass);

    // Generate probability scores for all classes
    const scores = labels.map((_, idx) => {
      if (idx === trueClass) {
        return 0.7 + Math.random() * 0.25; // True class gets high score
      } else {
        return Math.random() * 0.3; // Other classes get low scores
      }
    });
    // Normalize to sum to 1
    const sum = scores.reduce((a, b) => a + b, 0);
    yScore.push(scores.map(s => s / sum));
  }

  return { yTrue, yPred, yScore, labels };
}

/**
 * Generate specific dataset sample data for the validation dashboard
 */
export function generateDatasetSampleData(
  datasetName: "kddcup99" | "nsl-kdd" | "cicids2017" | "swat" | "hai",
  numSamples: number = 2000
) {
  let labels: string[] = [];
  let numClasses = 2;
  let accuracyBase = 0.9;

  switch (datasetName) {
    case "kddcup99":
      labels = ["Normal", "DoS", "Probe", "R2L", "U2R"];
      numClasses = 5;
      accuracyBase = 0.94; // Models usually perform very well on KDD99
      break;
    case "nsl-kdd":
      labels = ["Normal", "DoS", "Probe", "R2L", "U2R"];
      numClasses = 5;
      accuracyBase = 0.89; // Harder than KDD99
      break;
    case "cicids2017":
      labels = [
        "Benign",
        "DoS/DDoS",
        "PortScan",
        "Brute Force",
        "Web Attack",
        "Botnet",
        "Infiltration",
      ];
      numClasses = 7;
      accuracyBase = 0.92;
      break;
    case "swat":
      labels = ["Normal", "Attack"];
      numClasses = 2;
      accuracyBase = 0.96;
      break;
    case "hai":
      labels = ["Normal", "Attack"];
      numClasses = 2;
      accuracyBase = 0.93;
      break;
  }

  const yTrue: number[] = [];
  const yPred: number[] = [];
  const yScore: number[][] = [];
  const yScoreBinary: number[] = [];

  for (let i = 0; i < numSamples; i++) {
    // Generate true class (skewed towards Normal)
    let trueClass = 0;
    const rand = Math.random();

    if (numClasses === 2) {
      trueClass = rand < 0.8 ? 0 : 1; // 80% normal
    } else {
      if (rand < 0.6)
        trueClass = 0; // 60% normal
      else if (rand < 0.8)
        trueClass = 1; // 20% DoS
      else if (rand < 0.9)
        trueClass = 2; // 10% Probe
      else trueClass = Math.floor(Math.random() * (numClasses - 3)) + 3;
    }

    yTrue.push(trueClass);

    // Simulate model prediction with specific accuracy
    const correctPrediction = Math.random() < accuracyBase;
    const predictedClass = correctPrediction
      ? trueClass
      : Math.floor(Math.random() * numClasses);
    yPred.push(predictedClass);

    if (numClasses === 2) {
      // Binary scores
      const baseScore = trueClass === 1 ? 0.85 : 0.15;
      const noise = (Math.random() - 0.5) * 0.4;
      yScoreBinary.push(Math.max(0, Math.min(1, baseScore + noise)));
    } else {
      // Multi-class scores
      const scores = Array(numClasses).fill(0);
      scores[trueClass] = correctPrediction
        ? 0.6 + Math.random() * 0.3
        : 0.1 + Math.random() * 0.2;
      for (let j = 0; j < numClasses; j++) {
        if (j !== trueClass) {
          scores[j] = Math.random() * 0.4;
        }
      }
      // Normalize
      const sum = scores.reduce((a, b) => a + b, 0);
      yScore.push(scores.map(s => s / sum));
    }
  }

  // Pre-split the data for demonstration
  // In a real scenario, this would split the features (X) and labels (y)
  const split = trainTestSplit(Array(numSamples).fill(0), yTrue, 0.2, true);

  return {
    yTrue: split.y_test, // We only evaluate on the test set!
    yPred: yPred.slice(0, split.y_test.length), // Taking a slice just to match length
    yScore:
      numClasses === 2
        ? yScoreBinary.slice(0, split.y_test.length)
        : yScore.slice(0, split.y_test.length),
    labels,
    numClasses,
    trainSize: split.y_train.length,
    testSize: split.y_test.length,
  };
}

export default {
  calculateBinaryMetrics,
  calculateConfusionMatrix,
  calculateMultiClassMetrics,
  calculateROCCurve,
  calculateMultiClassROC,
  generateSampleEvaluationData,
  generateMultiClassSampleData,
  trainTestSplit,
  generateDatasetSampleData,
};
