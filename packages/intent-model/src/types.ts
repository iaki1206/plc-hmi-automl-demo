/**
 * packages/intent-model/src/types.ts
 *
 * RFC-001 §4.5.4 — Model Intent
 * Semantic layer over server/modelRegistry.ts + server/driftDetector.ts + server/adversarialService.ts
 */

import type { BaseIntent } from '../../intent-core/src/index.js';

export type ModelIntentLabel =
  | 'MODEL_CONFIDENT_PREDICTION'  // ✅ Epistemic < 0.1 AND aleatoric < 0.2
  | 'MODEL_UNCERTAIN'             // ⚠️ High uncertainty — treat prediction with additional caution
  | 'MODEL_DRIFTING'              // ⚠️ Distribution shift detected; schedule retraining
  | 'MODEL_ADVERSARIAL_BLIND'     // 🔴 Input resembles adversarial sample (FGSM/PGD pattern)
  | 'MODEL_BIAS_EXPLOIT';         // 🔴 Input deliberately targets a known training bias

/** Recommended downstream action based on model intent. */
export type ModelRecommendedAction =
  | 'PROCEED'          // Prediction reliable; use normally
  | 'FLAG_REVIEW'      // Attach warning flag; human review recommended
  | 'RETRAIN'          // Schedule model retraining urgently
  | 'ALERT_OPERATOR';  // Emit alert; human must decide

export interface ModelIntent extends BaseIntent {
  module: 'model';
  intent: ModelIntentLabel;

  modelId: string;
  inferenceId: string;

  /**
   * Aleatoric uncertainty — irreducible noise inherent in the data.
   * High aleatoric = ambiguous sensor readings (normal in OT).
   */
  aleatoricUncertainty: number;

  /**
   * Epistemic uncertainty — from insufficient training coverage.
   * High epistemic = model has never seen this pattern before.
   */
  epistemicUncertainty: number;

  /** Drift score from driftDetector.ts. 0.0 = no drift; 1.0 = severe drift. */
  driftScore: number;

  /** Name of the feature with the highest drift contribution. */
  topDriftFeature?: string;

  /** Recommended action for the Hermes decision layer. */
  recommendedAction: ModelRecommendedAction;
}
