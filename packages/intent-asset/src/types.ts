/**
 * packages/intent-asset/src/types.ts
 *
 * RFC-001 §4.5.2 — Asset Intent
 * Semantic layer over server/otDeviceRegistry.ts + server/baselineLearning.ts
 */

import type { BaseIntent } from '../../intent-core/src/index.js';

export type AssetIntentLabel =
  | 'ASSET_NORMAL_OPERATION'      // ✅ All metrics within 30-day baseline tolerances
  | 'ASSET_DEGRADED_PERFORMANCE'  // ⚠️ Latency/error spikes; no security breach
  | 'ASSET_CONFIG_DRIFT'          // ⚠️ Config changed without a change management ticket
  | 'ASSET_COMPROMISED_BEACON'    // 🔴 Asset contacting unknown/external IP
  | 'ASSET_SHADOW_CLONE'          // 🔴 Duplicate MAC or IP on network (rogue device)
  | 'ASSET_FIRMWARE_TAMPER';      // 🔴 Firmware hash mismatch vs. golden image

export type OTAssetType =
  | 'plc'
  | 'hmi'
  | 'sensor'
  | 'actuator'
  | 'network_device'
  | 'historian'
  | 'engineering_station'
  | 'other';

export interface AssetDeviationMetrics {
  /** ms delta vs. 30-day P95 baseline. Positive = slower. */
  latencyP95DeltaMs: number;
  /** Percentage delta vs. baseline error rate. Positive = more errors. */
  errorRateDelta: number;
  /** Number of new IPs that started communicating with this asset. */
  newPeerCount: number;
  /** Config file changes in the last 24 h (from OT device registry). */
  configChangesLast24h: number;
  /** true = firmware hash matches the known-good golden image. */
  firmwareHashMatch: boolean;
}

export interface AssetIntent extends BaseIntent {
  module: 'asset';
  intent: AssetIntentLabel;

  assetId: string;
  assetType: OTAssetType;

  /** Deviations from the 30-day rolling baseline. */
  deviationMetrics: AssetDeviationMetrics;
}
