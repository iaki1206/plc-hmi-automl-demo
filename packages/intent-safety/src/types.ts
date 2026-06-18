/**
 * packages/intent-safety/src/types.ts
 *
 * RFC-001 §4.5.5 — Safety Intent
 * Semantic layer over server/complianceEngine.ts + server/soarEngine.ts + server/digitalTwin.ts
 */

import type { BaseIntent } from '../../intent-core/src/index.js';

export type SafetyIntentLabel =
  | 'SAFETY_NORMAL'               // ✅ All parameters within safe operating range
  | 'SAFETY_DEGRADED_ACCEPTABLE'  // ⚠️ Warning zone; within SIL tolerance envelope
  | 'SAFETY_DEGRADED_CRITICAL'    // 🔴 Approaching safety limit — immediate operator attention required
  | 'SAFETY_BYPASS_DETECTED'      // 🔴 Safety function inhibited without authorization
  | 'SAFETY_CYPHER_ATTACK'        // 🔴 Safety system under coordinated cyber attack
  | 'SAFETY_STUXNET_PATTERN';     // 🔴 Multi-axis simultaneous parameter manipulation

/** IEC/NIST standard under which the safety function is assessed. */
export type SafetyStandard =
  | 'IEC_62443'
  | 'IEC_61508'
  | 'NIST_800_82'
  | 'ISA_99';

/** Direction the process parameter is trending. */
export type TrendDirection = 'rising' | 'falling' | 'stable';

export interface ProcessDeviation {
  /** Instrument tag name — e.g. "LIT101" (level indicator transmitter). */
  parameter: string;

  /** Current measured value. */
  actualValue: number;

  /** Safe operating range [min, max]. */
  safeRange: [number, number];

  /** How far outside the safe range (percent, 0 = at boundary). */
  deviationPercent: number;

  /** Current trend direction. */
  trendDirection: TrendDirection;
}

export interface SafetyIntent extends BaseIntent {
  module: 'safety';
  intent: SafetyIntentLabel;

  safetyFunctionId: string;

  /**
   * IEC 61508 Safety Integrity Level.
   * 1 = lowest; 3 = highest (nuclear, aviation).
   */
  silLevel: 1 | 2 | 3;

  /** Primary compliance standard governing this safety function. */
  iecStandard: SafetyStandard;

  /** Physical process deviation that triggered this intent. */
  processDeviation: ProcessDeviation;
}
