/**
 * packages/intent-core/src/types.ts
 *
 * RFC-001: NeoFlame Intent Architecture (NIA)
 * Central type contracts shared across all intent modules.
 *
 * IMPORTANT: This file is the single source of truth for the BaseIntent
 * contract. All module-specific intent packages (intent-traffic, intent-asset,
 * intent-user, intent-model, intent-safety) extend these types.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** Identifies which NeoFlame module produced an intent. */
export type IntentModule =
  | 'traffic'
  | 'asset'
  | 'user'
  | 'model'
  | 'safety';

/**
 * Computation tier that produced the intent.
 * - rule   : deterministic rules (fast, 0–5 ms)
 * - ml     : ML inference only (TRK25, GNN, LSTM-AE)
 * - hybrid : rules first, ML refines (recommended default)
 * - manual : human operator override
 */
export type IntentTier = 'rule' | 'ml' | 'hybrid' | 'manual';

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

/**
 * A single signal that supports the intent classification.
 * Evidence items together form the audit trail.
 */
export interface EvidenceItem {
  /** Human-readable description of the signal. */
  signal: string;

  /**
   * How much this signal contributed to the final classification.
   * Range: 0.0 (negligible) – 1.0 (decisive).
   */
  weight: number;

  /** Origin of the signal. */
  source: 'packet' | 'flow' | 'baseline' | 'ml' | 'rule';
}

// ---------------------------------------------------------------------------
// Context Snapshot
// ---------------------------------------------------------------------------

/**
 * Denormalized snapshot of relevant context captured at intent creation time.
 * Stored alongside the intent to avoid expensive joins at query time.
 */
export interface ContextSnapshot {
  assetId?: string;
  userId?: string;
  sessionId?: string;
  siteId?: string;
  /** Unix ms — when the snapshot was taken. */
  capturedAt: number;
}

// ---------------------------------------------------------------------------
// Explanation
// ---------------------------------------------------------------------------

/** Structured explanation returned by IntentEngine.explain(). */
export interface Explanation {
  intentId: string;
  summary: string;
  evidenceBreakdown: Array<{
    evidenceItem: EvidenceItem;
    interpretation: string;
  }>;
  alternativeIntents: Array<{
    intent: string;
    confidence: number;
    reason: string;
  }>;
  generatedAt: number;
}

// ---------------------------------------------------------------------------
// Base Intent
// ---------------------------------------------------------------------------

/**
 * Base interface for ALL intent types in NeoFlame.
 * Every module produces objects that conform to this contract.
 *
 * G1: confidence enables prioritization
 * G2: evidence + explanation satisfy explainability
 * G6: timestamp + id enable full audit trail
 */
export interface BaseIntent {
  // ── Identity ─────────────────────────────────────────────────────────────
  /** UUID v4. Unique across all modules and all time. */
  id: string;

  /** Which NeoFlame module produced this intent. */
  module: IntentModule;

  /** Unix ms timestamp of when the intent was generated. */
  timestamp: number;

  // ── Core Semantics ────────────────────────────────────────────────────────
  /**
   * The classified intent label.
   * Concrete type is narrowed by each subinterface (e.g. TrafficIntentLabel).
   */
  intent: string;

  /**
   * Confidence of the classification.
   * 0.0 = no confidence; 1.0 = certainty (in practice, never reaches 1.0).
   */
  confidence: number;

  // ── Evidence & Explainability (G2) ────────────────────────────────────────
  /**
   * Ordered list of signals that support this intent.
   * Must be non-empty. Minimum 1 evidence item required.
   */
  evidence: [EvidenceItem, ...EvidenceItem[]];

  /**
   * Human-readable explanation. 1–3 sentences.
   * Should reference specific values (register addresses, asset IDs, etc.).
   */
  explanation: string;

  // ── Provenance ────────────────────────────────────────────────────────────
  /** How this intent was computed. */
  tier: IntentTier;

  /**
   * Semver string of the intent engine that produced this.
   * Example: "1.0.0"
   * Used for intent versioning and migration (Q2 from RFC).
   */
  engineVersion: string;

  // ── Denormalized Context ─────────────────────────────────────────────────
  /**
   * Snapshot of relevant context at generation time.
   * Denormalized to avoid N+1 queries during alert correlation.
   */
  contextSnapshot: ContextSnapshot;
}

// ---------------------------------------------------------------------------
// Intent Event (input to engines)
// ---------------------------------------------------------------------------

/**
 * Discriminated union input type for all intent engines.
 * Each engine accepts the event variant relevant to its module.
 */
export type IntentEvent =
  | TrafficIntentEvent
  | AssetIntentEvent
  | UserIntentEvent
  | ModelIntentEvent
  | SafetyIntentEvent;

export interface TrafficIntentEvent {
  type: 'traffic';
  packetId?: string;
  flowId?: string;
  rawPayload?: Buffer;
  timestamp: number;
}

export interface AssetIntentEvent {
  type: 'asset';
  assetId: string;
  timestamp: number;
}

export interface UserIntentEvent {
  type: 'user';
  userId: string;
  sessionId: string;
  timestamp: number;
}

export interface ModelIntentEvent {
  type: 'model';
  modelId: string;
  inferenceId: string;
  timestamp: number;
}

export interface SafetyIntentEvent {
  type: 'safety';
  safetyFunctionId: string;
  timestamp: number;
}
