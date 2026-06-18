/**
 * packages/intent-unified/src/engine.ts
 *
 * RFC-001 §4.6 — Unified Context Engine (UCE)
 * Sprint 1 skeleton — interface + stub implementation.
 *
 * Sprint 1 scope:
 *   ✅ Interface defined (this file)
 *   ✅ register() / unregister() wiring
 *   ✅ Stub analyze() that returns a mock BENIGN intent
 *   🔲 Real correlation algorithms (Sprint 6–7)
 *   🔲 WebSocket push stream (Sprint 6–7)
 *   🔲 Hermes prompt building (Sprint 6–7)
 */

import { randomUUID } from 'crypto';
import type {
  Future,
  BaseIntent,
  IntentModule,
  Explanation,
} from '../../intent-core/src/index.js';
import { IntentFuture } from '../../intent-core/src/index.js';
import type {
  UnifiedIntent,
  TimeWindow,
  HistoryQuery,
  IntentCorrelation,
  RecommendedAction,
} from './types.js';

// ---------------------------------------------------------------------------
// UCE Interface
// ---------------------------------------------------------------------------

/**
 * Contract for the Unified Context Engine.
 * The UCE is a singleton per NeoFlame deployment (or per-tenant in SaaS).
 */
export interface UnifiedContextEngine {
  /**
   * Register a BaseIntent observable stream from a module engine.
   * Called once per module during server startup.
   */
  register(module: IntentModule, getLatest: () => Promise<BaseIntent | undefined>): void;

  /** Unregister a module (e.g. during graceful shutdown). */
  unregister(module: IntentModule): void;

  /**
   * Analyze all registered modules within the given time window.
   * Returns a unified assessment with cross-module correlations.
   * P95 target: < 100 ms (G1).
   */
  analyze(window: TimeWindow): Future<UnifiedIntent>;

  /**
   * Retrieve a stored explanation for a unified intent.
   * Used by Hermes drill-down and the Intent Center UI.
   */
  explain(unifiedIntentId: string): Future<Explanation>;

  /**
   * Query historical unified intents.
   * Used by Hermes to inject recent context into prompts.
   */
  history(query: HistoryQuery): Future<UnifiedIntent[]>;
}

// ---------------------------------------------------------------------------
// UCE Stub Implementation (Sprint 1)
// ---------------------------------------------------------------------------

type ModuleGetter = () => Promise<BaseIntent | undefined>;

/**
 * StubUnifiedContextEngine — Sprint 1 implementation.
 * Collects latest intents from registered modules and returns a mock
 * BENIGN UnifiedIntent. Real correlation algorithms in Sprint 6.
 */
export class StubUnifiedContextEngine implements UnifiedContextEngine {
  private readonly modules = new Map<IntentModule, ModuleGetter>();

  // ── Registration ──────────────────────────────────────────────────────────

  register(module: IntentModule, getLatest: ModuleGetter): void {
    this.modules.set(module, getLatest);
    console.info(`[UCE] Module registered: ${module}`);
  }

  unregister(module: IntentModule): void {
    this.modules.delete(module);
    console.info(`[UCE] Module unregistered: ${module}`);
  }

  // ── Analysis ─────────────────────────────────────────────────────────────

  analyze(window: TimeWindow): Future<UnifiedIntent> {
    return new IntentFuture<UnifiedIntent>(async (resolve, _reject, progress, signal) => {
      // Step 1: Collect latest intents from all registered modules
      progress(10);
      const intents: Partial<Record<IntentModule, BaseIntent>> = {};

      for (const [module, getLatest] of this.modules.entries()) {
        if (signal.aborted) return;
        const intent = await getLatest();
        if (intent) intents[module] = intent;
        progress(10 + (30 / this.modules.size));
      }

      progress(40);

      // Step 2: Correlation — stubbed for Sprint 1
      // TODO Sprint 6: implement temporal, causal, topological, semantic
      const correlations: IntentCorrelation[] = [];

      progress(70);

      // Step 3: Unified risk score — stub: average of all confidence values
      const confidences = Object.values(intents).map(i => i.confidence);
      const unifiedRiskScore = confidences.length > 0
        ? confidences.reduce((a, b) => a + b, 0) / confidences.length
        : 0;

      progress(85);

      // Step 4: Label assignment — stub threshold logic
      const unifiedIntent =
        unifiedRiskScore > 0.7 ? 'CRITICAL' :
        unifiedRiskScore > 0.5 ? 'MALICIOUS' :
        unifiedRiskScore > 0.3 ? 'SUSPICIOUS' :
        'BENIGN';

      // Step 5: Recommended actions — stub
      const recommendedActions: RecommendedAction[] = unifiedRiskScore > 0.5 ? [{
        action: 'Review flagged intent in Intent Center and escalate to Hermes for analysis.',
        priority: 'HIGH',
        confidence: unifiedRiskScore,
        sourceModule: 'uce',
        requiresHumanApproval: false,
      }] : [];

      const operatorSummary =
        `NeoFlame UCE assessed ${Object.keys(intents).length} module(s) in the ${
          (window.endMs - window.startMs) / 1000
        }s window. ` +
        `Unified risk score: ${(unifiedRiskScore * 100).toFixed(1)}%. ` +
        `Assessment: ${unifiedIntent}.`;

      progress(100);

      resolve({
        id: randomUUID(),
        timestamp: Date.now(),
        windowStartMs: window.startMs,
        windowEndMs: window.endMs,
        intents,
        correlations,
        unifiedRiskScore,
        unifiedIntent,
        recommendedActions,
        hermesPrompt: `[Sprint 6 TODO] Hermes prompt will be built here from UnifiedIntent.`,
        operatorSummary,
      });
    });
  }

  // ── Explanation (stub) ────────────────────────────────────────────────────

  explain(unifiedIntentId: string): Future<Explanation> {
    return new IntentFuture<Explanation>((resolve, _reject, progress) => {
      progress(100);
      resolve({
        intentId: unifiedIntentId,
        summary: `Unified intent explanation — full implementation in Sprint 6.`,
        evidenceBreakdown: [],
        alternativeIntents: [],
        generatedAt: Date.now(),
      });
    });
  }

  // ── History (stub) ────────────────────────────────────────────────────────

  history(_query: HistoryQuery): Future<UnifiedIntent[]> {
    // TODO Sprint 6: query unified_intents table
    return new IntentFuture<UnifiedIntent[]>((resolve, _reject, progress) => {
      progress(100);
      resolve([]);
    });
  }
}

// ---------------------------------------------------------------------------
// Singleton
// ---------------------------------------------------------------------------

/**
 * Global UCE instance.
 * Import and use in server boot sequence and tRPC routers.
 *
 * Example (server/_core/index.ts):
 *   import { uce } from '../packages/intent-unified/src/engine.js';
 *   import { TrafficIntentEngine } from '../packages/intent-traffic/src/engine.js';
 *
 *   const trafficEngine = new TrafficIntentEngine();
 *   uce.register('traffic', () => trafficEngine.analyze(latestEvent));
 */
export const uce: UnifiedContextEngine = new StubUnifiedContextEngine();
