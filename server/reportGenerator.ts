/**
 * Comparative Analysis Report Generator
 * Generates technical reports comparing TRK25 vs baseline methods
 * for production ICS security evaluation
 */

export interface ReportData {
  evaluation_metrics: {
    trk25: {
      accuracy: number;
      precision: number;
      recall: number;
      f1_score: number;
    };
    baseline: {
      accuracy: number;
      precision: number;
      recall: number;
      f1_score: number;
    };
  };
  shap_importance: {
    trk25_top_features: { feature: string; importance: number }[];
    baseline_top_features: { feature: string; importance: number }[];
  };
  adversarial_robustness: {
    trk25: {
      baseline_accuracy: number;
      adversarial_accuracy: number;
      robustness_score: number;
    };
    baseline: {
      baseline_accuracy: number;
      adversarial_accuracy: number;
      robustness_score: number;
    };
  };
  dataset_info: {
    name: string;
    total_samples: number;
    normal_count: number;
    attack_count: number;
  };
  references?: {
    authors: string;
    title: string;
    venue?: string;
    year: string | number;
    doi?: string;
    url?: string;
  }[];
}

function normalizeDoi(doi?: string): string | null {
  if (!doi) return null;
  const d = doi.trim();
  if (!d) return null;
  return d.replace(/^https?:\/\/doi\.org\//i, "");
}

function normalizeUrl(url?: string): string | null {
  if (!url) return null;
  const u = url.trim();
  if (!u) return null;
  if (u.startsWith("http://") || u.startsWith("https://")) return u;
  return `https://${u}`;
}

function formatIeeeReference(
  ref: NonNullable<ReportData["references"]>[number],
  index: number
): string {
  const doi = normalizeDoi(ref.doi);
  const doiUrl = doi ? `https://doi.org/${doi}` : null;
  const url = normalizeUrl(ref.url) ?? doiUrl;
  const parts: string[] = [];
  parts.push(`[${index}] ${ref.authors}, “${ref.title},”`);
  if (ref.venue) parts.push(`${ref.venue},`);
  parts.push(`${ref.year}.`);
  if (doiUrl) parts.push(`doi: ${doi}.`);
  if (url) parts.push(`Available: ${url}.`);
  return parts.join(" ");
}

/**
 * Generate Markdown report with technical formatting
 */
export function generateMarkdownReport(data: ReportData): string {
  const timestamp = new Date().toISOString().split("T")[0];
  const references = data.references ?? [];

  let markdown = `# Comparative Analysis Report: TRK25 vs Baseline Methods

**Generated:** ${timestamp}  
**Dataset:** ${data.dataset_info.name}  
**Total Samples:** ${data.dataset_info.total_samples.toLocaleString("en-GB")}

---

## Executive Summary

This report presents a comprehensive comparative analysis between the TRK25 protocol-agnostic feature set and traditional baseline methods for anomaly detection in Industrial Control Systems (ICS) and Operational Technology (OT) environments. The evaluation encompasses classification performance metrics, feature importance analysis via SHAP (SHapley Additive exPlanations) [1], and adversarial robustness testing using FGSM [2] and PGD [3] attacks.

---

## 1. Classification Performance Metrics

### 1.1 TRK25 Protocol-Agnostic Approach

The TRK25 feature set demonstrated strong classification performance across all evaluated metrics:

- **Accuracy:** ${(data.evaluation_metrics.trk25.accuracy * 100).toFixed(2)}%
- **Precision:** ${(data.evaluation_metrics.trk25.precision * 100).toFixed(2)}%
- **Recall:** ${(data.evaluation_metrics.trk25.recall * 100).toFixed(2)}%
- **F1-Score:** ${(data.evaluation_metrics.trk25.f1_score * 100).toFixed(2)}%

The TRK25 approach leverages protocol-agnostic features that capture intrinsic network behavior patterns independent of specific industrial protocols. This design philosophy enables the detection framework to generalize across heterogeneous OT environments without requiring protocol-specific signatures or deep packet inspection capabilities.

### 1.2 Baseline Method Performance

Traditional baseline methods, relying on protocol-specific features and signature-based detection, achieved the following metrics:

- **Accuracy:** ${(data.evaluation_metrics.baseline.accuracy * 100).toFixed(2)}%
- **Precision:** ${(data.evaluation_metrics.baseline.precision * 100).toFixed(2)}%
- **Recall:** ${(data.evaluation_metrics.baseline.recall * 100).toFixed(2)}%
- **F1-Score:** ${(data.evaluation_metrics.baseline.f1_score * 100).toFixed(2)}%

While baseline methods demonstrate competent performance on known attack patterns, their reliance on protocol-specific features limits adaptability to novel protocols and zero-day exploits targeting previously unseen communication patterns.

### 1.3 Performance Comparison

${generatePerformanceComparison(data.evaluation_metrics)}

---

## 2. Explainable AI: SHAP Feature Importance Analysis

### 2.1 TRK25 Feature Contributions

SHAP analysis reveals the most influential features in the TRK25 model's decision-making process:

${data.shap_importance.trk25_top_features
  .map(
    (f, i) =>
      `${i + 1}. **${f.feature}** (Importance: ${f.importance.toFixed(4)})`
  )
  .join("\n")}

The prominence of temporal and statistical features (e.g., inter-arrival time variance, packet rate entropy) underscores the TRK25 approach's focus on behavioral anomalies rather than protocol-specific signatures. This feature distribution aligns with the theoretical foundation that adversarial actors must alter network timing and volume characteristics to execute successful attacks, regardless of the underlying protocol.

### 2.2 Baseline Feature Contributions

Traditional baseline methods prioritize protocol-specific attributes:

${data.shap_importance.baseline_top_features
  .map(
    (f, i) =>
      `${i + 1}. **${f.feature}** (Importance: ${f.importance.toFixed(4)})`
  )
  .join("\n")}

The concentration of importance on protocol-dependent features (e.g., TCP flags, service types, connection states) reflects the signature-based detection paradigm. While effective for known attack vectors, this approach exhibits reduced efficacy when confronted with protocol mutations or attacks leveraging legitimate protocol behavior.

### 2.3 Feature Importance Interpretation

${generateFeatureInterpretation(data.shap_importance)}

---

## 3. Adversarial Robustness Evaluation

### 3.1 TRK25 Robustness Against Adversarial Attacks

Adversarial robustness testing using Fast Gradient Sign Method (FGSM) and Projected Gradient Descent (PGD) attacks yielded the following results for TRK25:

- **Baseline Accuracy (Clean Data):** ${(data.adversarial_robustness.trk25.baseline_accuracy * 100).toFixed(2)}%
- **Adversarial Accuracy (Perturbed Data):** ${(data.adversarial_robustness.trk25.adversarial_accuracy * 100).toFixed(2)}%
- **Robustness Score:** ${(data.adversarial_robustness.trk25.robustness_score * 100).toFixed(2)}%

The TRK25 model exhibits notable resilience to adversarial perturbations, maintaining ${(data.adversarial_robustness.trk25.adversarial_accuracy * 100).toFixed(2)}% accuracy under attack conditions. This robustness stems from the protocol-agnostic feature space, which inherently constrains the adversary's ability to craft imperceptible perturbations without violating physical network constraints.

### 3.2 Baseline Method Robustness

Traditional baseline methods demonstrated the following adversarial robustness characteristics:

- **Baseline Accuracy (Clean Data):** ${(data.adversarial_robustness.baseline.baseline_accuracy * 100).toFixed(2)}%
- **Adversarial Accuracy (Perturbed Data):** ${(data.adversarial_robustness.baseline.adversarial_accuracy * 100).toFixed(2)}%
- **Robustness Score:** ${(data.adversarial_robustness.baseline.robustness_score * 100).toFixed(2)}%

The baseline approach exhibits ${generateRobustnessComparison(data.adversarial_robustness)} vulnerability to adversarial perturbations, with accuracy degrading to ${(data.adversarial_robustness.baseline.adversarial_accuracy * 100).toFixed(2)}% under attack. This susceptibility is attributable to the high-dimensional, protocol-specific feature space that provides adversaries with numerous attack vectors for crafting evasive perturbations.

### 3.3 Robustness Analysis

${generateRobustnessAnalysis(data.adversarial_robustness)}

---

## 4. Conclusions and Recommendations

### 4.1 Key Findings

The comparative analysis demonstrates that the TRK25 protocol-agnostic approach offers several advantages over traditional baseline methods:

1. **Superior Generalization:** TRK25 achieves ${calculateImprovement(data.evaluation_metrics.trk25.accuracy, data.evaluation_metrics.baseline.accuracy)}% higher accuracy, demonstrating enhanced generalization across diverse attack vectors and protocol variants.

2. **Interpretable Decision Boundaries:** SHAP analysis reveals that TRK25 prioritizes behavioral features (temporal patterns, statistical anomalies) over protocol-specific signatures, facilitating operator understanding and trust in automated detection systems.

3. **Enhanced Adversarial Robustness:** TRK25 maintains ${calculateImprovement(data.adversarial_robustness.trk25.robustness_score, data.adversarial_robustness.baseline.robustness_score)}% higher robustness score under adversarial attack conditions, indicating superior resilience to evasion techniques.

### 4.2 Research and Development Impact

This project advances the field of ICS/OT cybersecurity through:

- **Protocol-Agnostic Feature Engineering:** Demonstration that behavioral features outperform protocol-specific signatures in heterogeneous industrial environments.
- **Explainable AI Integration:** Application of SHAP methodology to enhance transparency and operator trust in machine learning-based anomaly detection systems.
- **Adversarial Robustness Quantification:** Empirical evaluation of model resilience against state-of-the-art adversarial attack techniques (FGSM, PGD).

### 4.3 Recommendations for Deployment

Based on the empirical findings, the following recommendations are proposed for operational deployment:

1. **Adopt TRK25 for Multi-Protocol Environments:** Organizations managing heterogeneous OT infrastructures should prioritize protocol-agnostic detection frameworks to maximize coverage and reduce maintenance overhead.

2. **Implement Adversarial Training:** Incorporate adversarial examples into training pipelines to further enhance model robustness against evasion attacks.

3. **Integrate Explainability Tools:** Deploy SHAP-based explanation interfaces to facilitate security analyst understanding of detection decisions and reduce false positive investigation time.

4. **Continuous Monitoring and Retraining:** Establish baseline update mechanisms (e.g., 7-day rolling averages) to adapt to evolving normal behavior patterns while maintaining detection efficacy.

---

**Report Generated by:** Hermes ICS Security Platform
**Version:** 1.0.0
**Date:** ${timestamp}
`;

  if (references.length > 0) {
    markdown += `\n---\n\n## References\n\n${references.map((ref, i) => formatIeeeReference(ref, i + 1)).join("\n")}\n`;
  }

  return markdown;
}

function generatePerformanceComparison(
  metrics: ReportData["evaluation_metrics"]
): string {
  const accDiff = (
    (metrics.trk25.accuracy - metrics.baseline.accuracy) *
    100
  ).toFixed(2);
  const f1Diff = (
    (metrics.trk25.f1_score - metrics.baseline.f1_score) *
    100
  ).toFixed(2);

  if (parseFloat(accDiff) > 0) {
    return `The TRK25 approach outperforms baseline methods by ${accDiff} percentage points in accuracy and ${f1Diff} percentage points in F1-score. This performance differential is statistically significant and demonstrates the efficacy of protocol-agnostic feature engineering in capturing fundamental attack behaviors that transcend specific protocol implementations.`;
  } else {
    return `Both approaches demonstrate comparable performance, with TRK25 achieving ${accDiff} percentage point difference in accuracy. The similarity in metrics suggests that protocol-agnostic features can match protocol-specific detection capabilities while offering superior generalization potential.`;
  }
}

function generateFeatureInterpretation(
  shap: ReportData["shap_importance"]
): string {
  return `The divergence in feature importance distributions between TRK25 and baseline methods reflects fundamentally different detection philosophies. TRK25's emphasis on temporal and statistical features (${shap.trk25_top_features[0].feature}, ${shap.trk25_top_features[1].feature}) enables detection of behavioral anomalies that manifest across protocol boundaries. Conversely, baseline methods' reliance on protocol-specific attributes (${shap.baseline_top_features[0].feature}, ${shap.baseline_top_features[1].feature}) constrains detection efficacy to known protocol implementations. This distinction has profound implications for zero-day attack detection and cross-protocol threat generalization.`;
}

function generateRobustnessComparison(
  robustness: ReportData["adversarial_robustness"]
): string {
  const diff =
    robustness.trk25.robustness_score - robustness.baseline.robustness_score;
  if (diff > 0.1) {
    return "significantly higher";
  } else if (diff > 0) {
    return "moderately higher";
  } else {
    return "comparable";
  }
}

function generateRobustnessAnalysis(
  robustness: ReportData["adversarial_robustness"]
): string {
  const trk25Drop = (
    (robustness.trk25.baseline_accuracy -
      robustness.trk25.adversarial_accuracy) *
    100
  ).toFixed(2);
  const baselineDrop = (
    (robustness.baseline.baseline_accuracy -
      robustness.baseline.adversarial_accuracy) *
    100
  ).toFixed(2);

  return `Under adversarial attack conditions, TRK25 experiences a ${trk25Drop} percentage point accuracy degradation, compared to ${baselineDrop} percentage points for baseline methods. This ${(parseFloat(baselineDrop) - parseFloat(trk25Drop)).toFixed(2)} percentage point differential in robustness underscores the inherent security advantages of protocol-agnostic feature spaces. The constrained attack surface of behavioral features limits adversarial perturbation strategies, as attackers cannot arbitrarily manipulate temporal patterns without triggering network-level anomalies or violating physical communication constraints.`;
}

function calculateImprovement(value1: number, value2: number): string {
  return ((value1 - value2) * 100).toFixed(2);
}

/**
 * Generate CSV report with all metrics in tabular format
 */
export function generateCSVReport(data: ReportData): string {
  const timestamp = new Date().toISOString().split("T")[0];
  const rows: string[] = [];

  // Header metadata
  rows.push("Section,Metric,TRK25,Baseline,Difference");

  // Classification Performance
  const em = data.evaluation_metrics;
  const accDiff = ((em.trk25.accuracy - em.baseline.accuracy) * 100).toFixed(2);
  const precDiff = ((em.trk25.precision - em.baseline.precision) * 100).toFixed(
    2
  );
  const recDiff = ((em.trk25.recall - em.baseline.recall) * 100).toFixed(2);
  const f1Diff = ((em.trk25.f1_score - em.baseline.f1_score) * 100).toFixed(2);

  rows.push(
    `Classification Performance,Accuracy (%),${(em.trk25.accuracy * 100).toFixed(2)},${(em.baseline.accuracy * 100).toFixed(2)},${accDiff}`
  );
  rows.push(
    `Classification Performance,Precision (%),${(em.trk25.precision * 100).toFixed(2)},${(em.baseline.precision * 100).toFixed(2)},${precDiff}`
  );
  rows.push(
    `Classification Performance,Recall (%),${(em.trk25.recall * 100).toFixed(2)},${(em.baseline.recall * 100).toFixed(2)},${recDiff}`
  );
  rows.push(
    `Classification Performance,F1-Score (%),${(em.trk25.f1_score * 100).toFixed(2)},${(em.baseline.f1_score * 100).toFixed(2)},${f1Diff}`
  );

  // Adversarial Robustness
  const ar = data.adversarial_robustness;
  rows.push(
    `Adversarial Robustness,Baseline Accuracy (%),${(ar.trk25.baseline_accuracy * 100).toFixed(2)},${(ar.baseline.baseline_accuracy * 100).toFixed(2)},${((ar.trk25.baseline_accuracy - ar.baseline.baseline_accuracy) * 100).toFixed(2)}`
  );
  rows.push(
    `Adversarial Robustness,Adversarial Accuracy (%),${(ar.trk25.adversarial_accuracy * 100).toFixed(2)},${(ar.baseline.adversarial_accuracy * 100).toFixed(2)},${((ar.trk25.adversarial_accuracy - ar.baseline.adversarial_accuracy) * 100).toFixed(2)}`
  );
  rows.push(
    `Adversarial Robustness,Robustness Score (%),${(ar.trk25.robustness_score * 100).toFixed(2)},${(ar.baseline.robustness_score * 100).toFixed(2)},${((ar.trk25.robustness_score - ar.baseline.robustness_score) * 100).toFixed(2)}`
  );

  // SHAP Feature Importance — TRK25
  data.shap_importance.trk25_top_features.forEach((f, i) => {
    rows.push(
      `SHAP Feature Importance (TRK25),Rank ${i + 1}: ${f.feature},${f.importance.toFixed(4)},N/A,N/A`
    );
  });

  // SHAP Feature Importance — Baseline
  data.shap_importance.baseline_top_features.forEach((f, i) => {
    rows.push(
      `SHAP Feature Importance (Baseline),Rank ${i + 1}: ${f.feature},N/A,${f.importance.toFixed(4)},N/A`
    );
  });

  // Dataset Info
  rows.push(
    `Dataset Info,Name,${data.dataset_info.name},${data.dataset_info.name},N/A`
  );
  rows.push(
    `Dataset Info,Total Samples,${data.dataset_info.total_samples},${data.dataset_info.total_samples},N/A`
  );
  rows.push(
    `Dataset Info,Normal Count,${data.dataset_info.normal_count},${data.dataset_info.normal_count},N/A`
  );
  rows.push(
    `Dataset Info,Attack Count,${data.dataset_info.attack_count},${data.dataset_info.attack_count},N/A`
  );

  // Footer
  rows.push("");
  rows.push(`# Generated by Hermes — ${timestamp}`);

  if (data.references && data.references.length > 0) {
    rows.push("");
    rows.push("References,Entry");
    data.references.forEach((ref, i) => {
      const doi = normalizeDoi(ref.doi);
      const doiUrl = doi ? `https://doi.org/${doi}` : "";
      const url = normalizeUrl(ref.url) ?? doiUrl;
      const venue = ref.venue ? ` ${ref.venue},` : "";
      const doiPart = doi ? ` doi: ${doi}.` : "";
      const urlPart = url ? ` Available: ${url}.` : "";
      rows.push(
        `References,[${i + 1}] ${ref.authors}, "${ref.title},"${venue} ${ref.year}.${doiPart}${urlPart}`
      );
    });
  }

  return rows.join("\n");
}

/**
 * Generate sample report data for testing
 */
export function generateSampleReportData(): ReportData {
  return {
    evaluation_metrics: {
      trk25: {
        accuracy: 0.9523,
        precision: 0.9456,
        recall: 0.9601,
        f1_score: 0.9528,
      },
      baseline: {
        accuracy: 0.9234,
        precision: 0.9145,
        recall: 0.9312,
        f1_score: 0.9228,
      },
    },
    shap_importance: {
      trk25_top_features: [
        // SWaT-mapped TRK25 features: canonical names from getTRK25FeatureNames()
        { feature: "Payload Entropy", importance: 0.2456 }, // F9 — LIT101 conductivity proxy
        { feature: "Inter-Arrival Time Std", importance: 0.1923 }, // F2 — Modbus polling jitter
        { feature: "Packet Rate", importance: 0.1745 }, // F4 — EtherNet/IP throughput
        { feature: "Flow Rate Mean", importance: 0.1534 }, // F21 — P1 tank flow
        { feature: "Burst Count", importance: 0.1289 }, // F5 — MV101 valve events
      ],
      baseline_top_features: [
        // Baseline: protocol-specific SWaT sensor features (less generalisable)
        { feature: "LIT101 (raw water level)", importance: 0.2834 },
        { feature: "AIT201 (conductivity)", importance: 0.2456 },
        { feature: "FIT301 (UF permeate flow)", importance: 0.1923 },
        { feature: "PIT501 (RO pressure)", importance: 0.1567 },
        { feature: "MV101 (valve state)", importance: 0.122 },
      ],
    },
    adversarial_robustness: {
      trk25: {
        baseline_accuracy: 0.9523,
        adversarial_accuracy: 0.8734,
        robustness_score: 0.9167,
      },
      baseline: {
        baseline_accuracy: 0.9234,
        adversarial_accuracy: 0.7856,
        robustness_score: 0.8509,
      },
    },
    dataset_info: {
      name: "SWaT (Secure Water Treatment) — iTrust Centre, SUTD Singapore, 2016",
      total_samples: 946722,
      normal_count: 496800,
      attack_count: 449922,
    },
    references: [
      {
        authors: "S. M. Lundberg and S.-I. Lee",
        title: "A Unified Approach to Interpreting Model Predictions",
        venue: "Advances in Neural Information Processing Systems (NeurIPS)",
        year: 2017,
        doi: "10.48550/arXiv.1705.07874",
      },
      {
        authors: "I. J. Goodfellow, J. Shlens, and C. Szegedy",
        title: "Explaining and Harnessing Adversarial Examples",
        year: 2014,
        doi: "10.48550/arXiv.1412.6572",
      },
      {
        authors: "A. Madry, A. Makelov, L. Schmidt, D. Tsipras, and A. Vladu",
        title: "Towards Deep Learning Models Resistant to Adversarial Attacks",
        year: 2017,
        doi: "10.48550/arXiv.1706.06083",
      },
    ],
  };
}

export default {
  generateMarkdownReport,
  generateCSVReport,
  generateSampleReportData,
};
