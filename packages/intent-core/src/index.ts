/**
 * packages/intent-core/src/index.ts
 *
 * RFC-001: NeoFlame Intent Architecture (NIA)
 * Public API surface of the intent-core package.
 *
 * All NIA packages (intent-traffic, intent-asset, intent-user,
 * intent-model, intent-safety, intent-unified) import from here.
 */

// Types — BaseIntent contract and supporting interfaces
export type {
  IntentModule,
  IntentTier,
  EvidenceItem,
  ContextSnapshot,
  Explanation,
  BaseIntent,
  IntentEvent,
  TrafficIntentEvent,
  AssetIntentEvent,
  UserIntentEvent,
  ModelIntentEvent,
  SafetyIntentEvent,
} from './types.js';

// Future — async lifecycle management
export type {
  IntentFutureStatus,
  Future,
  IntentEngine,
} from './future.js';

export {
  IntentFuture,
  resolvedFuture,
  rejectedFuture,
} from './future.js';
