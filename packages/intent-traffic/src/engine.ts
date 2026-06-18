/**
 * packages/intent-traffic/src/engine.ts
 *
 * RFC-001 §4.5.1 — Traffic Intent Engine
 * Implements IntentEngine<TrafficIntent> using a hybrid rule + ML approach.
 *
 * Architecture:
 *   1. Rule tier  (0–30 ms)  — deterministic function-code and register checks
 *   2. ML tier    (30–80 ms) — TRK25 ensemble score + SHAP top-5 features
 *   3. Synthesis  (80–100 ms) — combine evidence, build explanation, return intent
 *
 * AbortSignal is passed to all async operations so IntentFuture.cancel()
 * propagates cleanly throughout the pipeline.
 */

import { randomUUID } from 'crypto';
import {
  IntentFuture,
  IntentEngine,
  Future,
  resolvedFuture,
  type IntentEvent,
  type TrafficIntentEvent,
  type EvidenceItem,
  type ContextSnapshot,
  type Explanation,
} from '../../intent-core/src/index.js';

import type { TrafficIntent, TrafficIntentLabel, OTProtocol } from './types.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ENGINE_VERSION = '1.0.0';

/** Thresholds for TRK25 score → intent mapping. */
const TRK25_THRESHOLDS = {
  BENIGN:     0.30,
  SUSPICIOUS: 0.70,
} as const;

/** Safe Modbus function codes (read-only operations). */
const MODBUS_READ_CODES = new Set([1, 2, 3, 4, 7, 11, 12, 17, 20, 24]);

/** Modbus write function codes — require stricter scrutiny. */
const MODBUS_WRITE_CODES = new Set([5, 6, 15, 16, 21, 22, 23]);

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

/**
 * TrafficIntentEngine — Sprint 1 implementation.
 *
 * Phase 1 (Sprint 1–2):
 *   - Rule-based tier fully implemented.
 *   - ML tier stubbed; will be wired to TRK25 in Sprint 2.
 *   - analyzeBatch delegates to serial analyze() calls; parallelization in Sprint 3.
 */
export class TrafficIntentEngine implements IntentEngine<TrafficIntent> {

  // ── Public API ────────────────────────────────────────────────────────────

  analyze(event: IntentEvent): Future<TrafficIntent> {
    if (event.type !== 'traffic') {
      return new IntentFuture<TrafficIntent>((_resolve, reject) => {
        reject(new Error(`TrafficIntentEngine: unexpected event type "${event.type}"`));
      });
    }

    const trafficEvent = event as TrafficIntentEvent;

    return new IntentFuture<TrafficIntent>((resolve, reject, progress, signal) => {
      this.runAnalysis(trafficEvent, progress, signal)
        .then(resolve)
        .catch(reject);
    });
  }

  analyzeBatch(events: IntentEvent[]): Future<TrafficIntent[]> {
    return new IntentFuture<TrafficIntent[]>(async (resolve, reject, progress, signal) => {
      const results: TrafficIntent[] = [];
      const total = events.length;

      for (let i = 0; i < total; i++) {
        if (signal.aborted) {
          reject(new Error('TrafficIntentEngine: batch cancelled'));
          return;
        }

        const future = this.analyze(events[i]);
        const intent = await future;
        results.push(intent);
        progress(Math.round(((i + 1) / total) * 100));
      }

      resolve(results);
    });
  }

  explain(intentId: string): Future<Explanation> {
    // TODO Sprint 2: retrieve persisted intent from intent_logs and build explanation
    return resolvedFuture<Explanation>({
      intentId,
      summary: `Explanation for intent ${intentId} — full implementation in Sprint 2.`,
      evidenceBreakdown: [],
      alternativeIntents: [],
      generatedAt: Date.now(),
    });
  }

  // ── Private Pipeline ──────────────────────────────────────────────────────

  private async runAnalysis(
    event: TrafficIntentEvent,
    progress: (p: number) => void,
    signal: AbortSignal
  ): Promise<TrafficIntent> {

    // Phase 1: Parse event (0–10%)
    progress(10);
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

    const protocol  = this.detectProtocol(event);
    const funcCode  = this.extractFunctionCode(event);
    const register  = this.extractRegister(event);

    // Phase 2: Rule tier (10–30%)
    progress(20);
    const ruleEvidence = this.applyRules({ protocol, funcCode, register });
    progress(30);
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

    // Phase 3: ML tier (30–80%) — stubbed until TRK25 integration in Sprint 2
    progress(40);
    const { trk25Score, anomalyFeatures } = await this.runMLInference(event, signal);
    progress(80);
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

    // Phase 4: Synthesis (80–100%)
    const mlEvidence = this.buildMLEvidence(trk25Score, anomalyFeatures);
    const allEvidence: [EvidenceItem, ...EvidenceItem[]] = [
      ...ruleEvidence,
      ...mlEvidence,
    ] as [EvidenceItem, ...EvidenceItem[]];

    const { intent, confidence } = this.classifyIntent({
      ruleEvidence,
      trk25Score,
      protocol,
      funcCode,
      register,
    });

    const explanation = this.buildExplanation(intent, allEvidence, trk25Score);

    const contextSnapshot: ContextSnapshot = {
      capturedAt: Date.now(),
    };

    progress(100);

    return {
      id:              randomUUID(),
      module:          'traffic',
      timestamp:       event.timestamp,
      intent,
      confidence,
      evidence:        allEvidence,
      explanation,
      tier:            'hybrid',
      engineVersion:   ENGINE_VERSION,
      contextSnapshot,
      level:           event.packetId ? 'packet' : 'flow',
      flowId:          event.flowId,
      packetId:        event.packetId,
      protocol,
      functionCode:    funcCode,
      register,
      trk25Score,
      anomalyFeatures,
    };
  }

  // ── Rule Engine ───────────────────────────────────────────────────────────

  private applyRules(ctx: {
    protocol: OTProtocol;
    funcCode?: number;
    register?: number;
  }): EvidenceItem[] {
    const items: EvidenceItem[] = [];

    if (ctx.protocol === 'modbus' && ctx.funcCode !== undefined) {
      if (MODBUS_READ_CODES.has(ctx.funcCode)) {
        items.push({
          signal: `Modbus functionCode=${ctx.funcCode} (read-only operation)`,
          weight: 0.4,
          source: 'rule',
        });
      } else if (MODBUS_WRITE_CODES.has(ctx.funcCode)) {
        items.push({
          signal: `Modbus functionCode=${ctx.funcCode} (write operation — elevated scrutiny)`,
          weight: 0.7,
          source: 'rule',
        });
      }
    }

    return items;
  }

  // ── ML Stub ───────────────────────────────────────────────────────────────

  /**
   * Sprint 1 stub: returns neutral score.
   * Sprint 2: replace with actual TRK25 ensemble call.
   */
  private async runMLInference(
    _event: TrafficIntentEvent,
    _signal: AbortSignal
  ): Promise<{ trk25Score: number; anomalyFeatures: Record<string, number> }> {
    // TODO Sprint 2: call TRK25 via server/haiService.ts
    return {
      trk25Score: 0.1,
      anomalyFeatures: {},
    };
  }

  // ── Classification ────────────────────────────────────────────────────────

  private classifyIntent(ctx: {
    ruleEvidence: EvidenceItem[];
    trk25Score: number;
    protocol: OTProtocol;
    funcCode?: number;
    register?: number;
  }): { intent: TrafficIntentLabel; confidence: number } {

    const { trk25Score, funcCode } = ctx;

    // High ML score → attack classification
    if (trk25Score > TRK25_THRESHOLDS.SUSPICIOUS) {
      if (funcCode !== undefined && MODBUS_WRITE_CODES.has(funcCode)) {
        return { intent: 'SETPOINT_MANIPULATION', confidence: trk25Score };
      }
      return { intent: 'PROCESS_SABOTAGE', confidence: trk25Score * 0.9 };
    }

    // Suspicious ML score
    if (trk25Score > TRK25_THRESHOLDS.BENIGN) {
      return { intent: 'RECONNAISSANCE', confidence: trk25Score };
    }

    // Low ML score → benign; use function code to distinguish
    if (funcCode !== undefined && MODBUS_READ_CODES.has(funcCode)) {
      return { intent: 'SUPERVISION_POLL', confidence: 1 - trk25Score };
    }
    if (funcCode !== undefined && MODBUS_WRITE_CODES.has(funcCode)) {
      return { intent: 'PROCESS_CONTROL', confidence: 1 - trk25Score };
    }

    return { intent: 'UNKNOWN', confidence: 0.5 };
  }

  // ── Evidence builders ─────────────────────────────────────────────────────

  private buildMLEvidence(
    trk25Score: number,
    features: Record<string, number>
  ): EvidenceItem[] {
    const items: EvidenceItem[] = [];

    items.push({
      signal: `TRK25 ensemble anomaly score: ${trk25Score.toFixed(3)}`,
      weight: 0.6,
      source: 'ml',
    });

    for (const [feature, shap] of Object.entries(features).slice(0, 5)) {
      items.push({
        signal: `TRK25 feature "${feature}" SHAP contribution: ${shap.toFixed(3)}`,
        weight: shap,
        source: 'ml',
      });
    }

    return items;
  }

  // ── Explanation builder ───────────────────────────────────────────────────

  private buildExplanation(
    intent: TrafficIntentLabel,
    evidence: EvidenceItem[],
    trk25Score: number
  ): string {
    const topSignal = evidence
      .slice()
      .sort((a, b) => b.weight - a.weight)[0]?.signal ?? 'no signals';

    return (
      `Classified as ${intent} (TRK25 score: ${trk25Score.toFixed(3)}). ` +
      `Primary signal: ${topSignal}. ` +
      `${evidence.length} evidence items collected.`
    );
  }

  // ── Protocol & field extraction ───────────────────────────────────────────

  private detectProtocol(_event: TrafficIntentEvent): OTProtocol {
    // TODO Sprint 2: parse from raw payload or flow metadata
    return 'modbus';
  }

  private extractFunctionCode(_event: TrafficIntentEvent): number | undefined {
    // TODO Sprint 2: parse Modbus/S7/DNP3 PDU from rawPayload
    return undefined;
  }

  private extractRegister(_event: TrafficIntentEvent): number | undefined {
    // TODO Sprint 2: parse register address from PDU
    return undefined;
  }
}
