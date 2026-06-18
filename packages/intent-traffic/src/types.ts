/**
 * packages/intent-traffic/src/types.ts
 *
 * RFC-001 §4.5.1 — Traffic Intent
 * Extension of BaseIntent for the Traffic module.
 *
 * NeoFlame context:
 *   Input:  server/ingestion.ts, server/haiService.ts, TRK25 feature vector
 *   Engine: TrafficIntentEngine (packages/intent-traffic/src/engine.ts)
 */

import type { BaseIntent } from '../../intent-core/src/index.js';

// ---------------------------------------------------------------------------
// Traffic Intent Labels
// ---------------------------------------------------------------------------

/**
 * Classified operational intent of an OT traffic flow or packet.
 *
 * Severity bands:
 *   ✅ BENIGN   — expected, operationally necessary behavior
 *   ⚠️ SUSPICIOUS — unusual, warrants investigation
 *   🔴 ATTACK   — confirmed or highly probable malicious activity
 *   ❓ UNKNOWN  — insufficient evidence; escalate to human operator
 */
export type TrafficIntentLabel =
  // ── Benign ────────────────────────────────────────────────────────────────
  | 'SUPERVISION_POLL'       // HMI polls PLC status registers on schedule
  | 'MAINTENANCE_READ'       // Technician reads diagnostics / coil values
  | 'CALIBRATION_WRITE'      // Setpoint write within documented safe range
  | 'BACKUP_SYNC'            // Config/firmware backup to engineering station
  | 'PROCESS_CONTROL'        // Automated PID/control loop write

  // ── Suspicious ────────────────────────────────────────────────────────────
  | 'RECONNAISSANCE'         // Systematic register enumeration / Modbus scan

  // ── Attack ────────────────────────────────────────────────────────────────
  | 'SETPOINT_MANIPULATION'  // Write to critical register outside safe range
  | 'LATERAL_MOVEMENT'       // Cross-zone communication bypassing conduit rules
  | 'PROCESS_SABOTAGE'       // Coordinated multi-register writes to disrupt process
  | 'DATA_EXFILTRATION'      // Bulk reads to unknown / external destination

  // ── Unknown ───────────────────────────────────────────────────────────────
  | 'UNKNOWN';               // Cannot determine — escalate

// ---------------------------------------------------------------------------
// Supported OT Protocols
// ---------------------------------------------------------------------------

export type OTProtocol =
  | 'modbus'
  | 's7'
  | 'dnp3'
  | 'opcua'
  | 'ethernet_ip'
  | 'profinet'
  | 'iec104'
  | 'other';

// ---------------------------------------------------------------------------
// Traffic Intent
// ---------------------------------------------------------------------------

/**
 * Intent produced by the Traffic Intent Engine.
 *
 * Extends BaseIntent with OT-protocol-specific fields and the
 * TRK25 score from the existing anomaly detection pipeline.
 */
export interface TrafficIntent extends BaseIntent {
  module: 'traffic';
  intent: TrafficIntentLabel;

  // ── Granularity ───────────────────────────────────────────────────────────
  /** Whether the intent was classified at flow or packet granularity. */
  level: 'flow' | 'packet';
  flowId?: string;
  packetId?: string;

  // ── Protocol ─────────────────────────────────────────────────────────────
  protocol: OTProtocol;

  /**
   * OT function code extracted from the packet.
   * Modbus: e.g. 3 = Read Holding Registers, 6 = Write Single Register.
   * S7: e.g. 0x04 = Read, 0x05 = Write.
   */
  functionCode?: number;

  /**
   * Register address or data object address targeted by the operation.
   */
  register?: number;

  /**
   * Value written (for write operations).
   * May be numeric (setpoint) or raw buffer (multi-register writes).
   */
  value?: number;

  // ── ML Layer ─────────────────────────────────────────────────────────────
  /**
   * Raw anomaly score from the TRK25 ensemble model.
   * Thresholds: < 0.3 benign, 0.3–0.7 suspicious, > 0.7 likely attack.
   */
  trk25Score: number;

  /**
   * Top-5 TRK25 feature contributions by SHAP value.
   * Keys are TRK25 feature names; values are SHAP magnitudes.
   * Example: { "retransmission_rate": 0.42, "pkt_interval_std": 0.31, ... }
   */
  anomalyFeatures: Record<string, number>;
}
