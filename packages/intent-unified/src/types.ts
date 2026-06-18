/**
 * packages/intent-unified/src/types.ts
 *
 * RFC-001 §4.6 — Unified Context Engine types
 * Output types of the UCE layer that aggregates all module intents.
 */

import type {
  IntentModule,
  BaseIntent,
} from '../../intent-core/src/index.js';

// ---------------------------------------------------------------------------
// Unified Intent Label
// ---------------------------------------------------------------------------

/** Overall severity assessment after correlating all module intents. */
export type UnifiedIntentLabel =
  | 'BENIGN'       // All modules report normal or suspicious with low confidence
  | 'SUSPICIOUS'   // One or more modules flagged suspicious; no confirmed attack
  | 'MALICIOUS'    // Confirmed attack pattern in one or more modules
  | 'CRITICAL';    // Multi-module correlated attack; safety risk identified

// ---------------------------------------------------------------------------
// Correlation Types
// ---------------------------------------------------------------------------

export type CorrelationType =
  | 'TEMPORAL'      // Two intents within UCE_WINDOW_MS of each other
  | 'CAUSAL'        // Asset A's intent causally preceded asset B's
  | 'TOPOLOGICAL'   // Purdue model level violation (e.g. L3 → L1 bypass)
  | 'SEMANTIC';     // High embedding similarity between explanations

export interface IntentCorrelation {
  type: CorrelationType;
  /** Correlation strength. 0.0 (none) – 1.0 (definitive). */
  score: number;
  /** Human-readable correlation explanation for Hermes and operators. */
  explanation: string;
  /** Which modules are involved in this correlation. */
  involvedModules: IntentModule[];
  /** Set only for TEMPORAL correlations. */
  temporalGapMs?: number;
}

// ---------------------------------------------------------------------------
// Recommended Actions
// ---------------------------------------------------------------------------

export type ActionPriority = 'IMMEDIATE' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface RecommendedAction {
  /** Short imperative description of the action. */
  action: string;
  priority: ActionPriority;
  confidence: number;
  sourceModule: IntentModule | 'hermes' | 'uce';
  /**
   * true for any action that cannot be trivially reversed.
   * Hermes MUST NOT execute these autonomously (RFC G5, Q7).
   */
  requiresHumanApproval: boolean;
}

// ---------------------------------------------------------------------------
// Unified Intent
// ---------------------------------------------------------------------------

export interface UnifiedIntent {
  id: string;
  timestamp: number;
  windowStartMs: number;
  windowEndMs: number;

  /**
   * Per-module intents collected within the UCE time window.
   * undefined means the module produced no intent in this window.
   */
  intents: Partial<Record<IntentModule, BaseIntent>>;

  /** Correlations discovered between module intents. */
  correlations: IntentCorrelation[];

  /** Weighted composite risk score. 0.0 – 1.0. */
  unifiedRiskScore: number;

  /** Qualitative label after cross-module correlation. */
  unifiedIntent: UnifiedIntentLabel;

  /** Operator-facing actions recommended by the UCE. */
  recommendedActions: RecommendedAction[];

  /**
   * Pre-built Hermes prompt.
   * Injected with all intent data; ready to send to the LLM.
   */
  hermesPrompt: string;

  /** 2–3 sentence plain-language summary for the operator. */
  operatorSummary: string;
}

// ---------------------------------------------------------------------------
// UCE Query types
// ---------------------------------------------------------------------------

export interface TimeWindow {
  startMs: number;
  endMs: number;
}

export interface HistoryQuery {
  startMs: number;
  endMs: number;
  modules?: IntentModule[];
  minRiskScore?: number;
  limit?: number;
}
