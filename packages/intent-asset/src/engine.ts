/**
 * packages/intent-asset/src/engine.ts
 *
 * RFC-001 §4.5.2 — Asset Intent Engine
 * Sprint 2 stub — fully typed, wired to IntentFuture.
 *
 * TODO Sprint 3:
 *   - Wire getLatestAssetMetrics() from server/otDeviceRegistry.ts
 *   - Wire getBaselineForAsset() from server/baselineLearning.ts
 *   - Implement rule tier for each deviation metric
 */

import { randomUUID } from 'crypto';
import {
  IntentFuture,
  resolvedFuture,
  type IntentEngine,
  type Future,
  type IntentEvent,
  type AssetIntentEvent,
  type EvidenceItem,
  type Explanation,
} from '../../intent-core/src/index.js';

import type {
  AssetIntent,
  AssetIntentLabel,
  AssetDeviationMetrics,
} from './types.js';

const ENGINE_VERSION = '1.0.0';

export class AssetIntentEngine implements IntentEngine<AssetIntent> {

  analyze(event: IntentEvent): Future<AssetIntent> {
    if (event.type !== 'asset') {
      return new IntentFuture<AssetIntent>((_resolve, reject) => {
        reject(new Error(`AssetIntentEngine: unexpected event type "${event.type}"`));
      });
    }
    const assetEvent = event as AssetIntentEvent;

    return new IntentFuture<AssetIntent>(async (resolve, _reject, progress) => {
      progress(20);

      // TODO Sprint 3: fetch real metrics from otDeviceRegistry and baselineLearning
      const deviationMetrics: AssetDeviationMetrics = {
        latencyP95DeltaMs:    0,
        errorRateDelta:       0,
        newPeerCount:         0,
        configChangesLast24h: 0,
        firmwareHashMatch:    true,
      };

      progress(60);

      const { intent, confidence } = this.classify(deviationMetrics);
      const evidence: [EvidenceItem, ...EvidenceItem[]] = [{
        signal: `Asset ${assetEvent.assetId} — all deviation metrics within tolerance (stub).`,
        weight: 0.5,
        source: 'baseline',
      }];

      progress(100);

      resolve({
        id:              randomUUID(),
        module:          'asset',
        timestamp:       assetEvent.timestamp,
        intent,
        confidence,
        evidence,
        explanation:     `Asset ${assetEvent.assetId} classified as ${intent}. Stub implementation — Sprint 3 wires real metrics.`,
        tier:            'rule',
        engineVersion:   ENGINE_VERSION,
        contextSnapshot: { assetId: assetEvent.assetId, capturedAt: Date.now() },
        assetId:         assetEvent.assetId,
        assetType:       'plc',   // TODO: resolve from OT registry
        deviationMetrics,
      });
    });
  }

  analyzeBatch(events: IntentEvent[]): Future<AssetIntent[]> {
    return new IntentFuture<AssetIntent[]>(async (resolve, reject, progress) => {
      const results: AssetIntent[] = [];
      for (let i = 0; i < events.length; i++) {
        const f = this.analyze(events[i]);
        results.push(await f);
        progress(Math.round(((i + 1) / events.length) * 100));
      }
      resolve(results);
    });
  }

  explain(intentId: string): Future<Explanation> {
    return resolvedFuture<Explanation>({
      intentId,
      summary: `Asset intent explanation — Sprint 3 implementation.`,
      evidenceBreakdown: [],
      alternativeIntents: [],
      generatedAt: Date.now(),
    });
  }

  private classify(m: AssetDeviationMetrics): { intent: AssetIntentLabel; confidence: number } {
    if (!m.firmwareHashMatch)         return { intent: 'ASSET_FIRMWARE_TAMPER',   confidence: 0.95 };
    if (m.newPeerCount > 2)           return { intent: 'ASSET_COMPROMISED_BEACON', confidence: 0.80 };
    if (m.configChangesLast24h > 3)   return { intent: 'ASSET_CONFIG_DRIFT',       confidence: 0.70 };
    if (m.latencyP95DeltaMs > 200)    return { intent: 'ASSET_DEGRADED_PERFORMANCE', confidence: 0.65 };
    return { intent: 'ASSET_NORMAL_OPERATION', confidence: 0.90 };
  }
}
