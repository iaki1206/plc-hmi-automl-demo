/**
 * packages/intent-core/src/future.ts
 *
 * RFC-001: NeoFlame Intent Architecture (NIA)
 * IntentFuture — async wrapper with cancellation, progress, and status.
 *
 * Design goals satisfied:
 *   G1  — Responsive: UI can react immediately, progress keeps operator informed.
 *   G7  — Cancellable: AbortController propagates to any signal-aware child.
 *
 * Usage:
 *   const future = trafficIntentEngine.analyze(event);
 *   future.onProgress = (p) => setProgress(p);
 *   future.then(intent => render(intent)).catch(err => showError(err));
 *   // On unmount: future.cancel();
 */

import type { BaseIntent, IntentEvent, Explanation } from './types.js';

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

export type IntentFutureStatus =
  | 'pending'
  | 'resolved'
  | 'rejected'
  | 'cancelled';

// ---------------------------------------------------------------------------
// Future interface
// ---------------------------------------------------------------------------

/**
 * Enhanced async handle returned by every IntentEngine.analyze() call.
 * Extends Promise<T> so it is fully compatible with async/await.
 */
export interface Future<T> extends Promise<T> {
  /** Abort pending computation. Safe to call multiple times. */
  cancel(): void;

  /** Current lifecycle state of this future. */
  readonly status: IntentFutureStatus;

  /**
   * Completion percentage.
   * 0 = not started; 100 = computation done (just before resolution).
   */
  readonly progress: number;

  /**
   * Optional progress callback.
   * Assign before the future resolves to receive incremental updates.
   *
   * Example progress checkpoints for a hybrid intent engine:
   *   10  — event received, parsed
   *   30  — rule-based tier complete
   *   60  — ML inference complete
   *   90  — evidence assembly complete
   *  100  — intent object ready (emitted just before resolve)
   */
  onProgress?: (percent: number) => void;
}

// ---------------------------------------------------------------------------
// IntentFuture implementation
// ---------------------------------------------------------------------------

/**
 * Concrete implementation of Future<T>.
 *
 * The executor signature mirrors the native Promise constructor but adds:
 *   - reportProgress(percent): informs the UI of intermediate steps
 *   - signal: AbortSignal that resolves when cancel() is called
 *
 * Executor example:
 *
 *   new IntentFuture<TrafficIntent>((resolve, reject, progress, signal) => {
 *     progress(10);
 *     const rules = runRuleEngine(event, signal);    // respects signal
 *     progress(30);
 *     const ml    = runMLInference(event, signal);   // respects signal
 *     progress(90);
 *     const intent = assemble(rules, ml);
 *     progress(100);
 *     resolve(intent);
 *   });
 */
export class IntentFuture<T> implements Future<T> {
  private _status: IntentFutureStatus = 'pending';
  private _progress = 0;
  private readonly _abortController = new AbortController();
  private readonly _promise: Promise<T>;

  /** Populated by caller: `future.onProgress = (p) => setProgress(p)` */
  onProgress?: (percent: number) => void;

  constructor(
    executor: (
      resolve: (value: T) => void,
      reject: (reason: Error) => void,
      reportProgress: (percent: number) => void,
      signal: AbortSignal
    ) => void
  ) {
    this._promise = new Promise<T>((resolve, reject) => {
      executor(
        (value) => {
          this._status = 'resolved';
          resolve(value);
        },
        (reason) => {
          this._status = 'rejected';
          reject(reason);
        },
        (percent) => {
          this._progress = Math.min(100, Math.max(0, percent));
          this.onProgress?.(this._progress);
        },
        this._abortController.signal
      );
    });
  }

  // ── Getters ───────────────────────────────────────────────────────────────

  get status(): IntentFutureStatus   { return this._status; }
  get progress(): number             { return this._progress; }

  // ── Cancellation ─────────────────────────────────────────────────────────

  /**
   * Abort the pending computation.
   * The AbortSignal propagates to all child operations that observe it.
   * After cancel(), status becomes 'cancelled'.
   *
   * Callers SHOULD log cancelled intents for audit trail (RFC Q1).
   */
  cancel(): void {
    if (this._status === 'pending') {
      this._abortController.abort();
      this._status = 'cancelled';
    }
  }

  // ── Promise interface delegation ──────────────────────────────────────────

  then<TResult1 = T, TResult2 = never>(
    onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this._promise.then(onfulfilled, onrejected);
  }

  catch<TResult = never>(
    onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null
  ): Promise<T | TResult> {
    return this._promise.catch(onrejected);
  }

  finally(onfinally?: (() => void) | null): Promise<T> {
    return this._promise.finally(onfinally);
  }

  readonly [Symbol.toStringTag] = 'IntentFuture';
}

// ---------------------------------------------------------------------------
// IntentEngine interface
// ---------------------------------------------------------------------------

/**
 * Contract that every module-specific intent engine must implement.
 *
 * Implementation checklist:
 *   ✅ analyze()      — single-event analysis; returns IntentFuture<T>
 *   ✅ analyzeBatch() — bulk analysis; returns IntentFuture<T[]>
 *   ✅ explain()      — retrieve stored explanation for an intent ID
 *
 * Engines must:
 *   - Respect AbortSignal on all async operations (fetch, DB, ML inference).
 *   - Call reportProgress() at meaningful checkpoints.
 *   - Never return T directly — always wrap in IntentFuture.
 */
export interface IntentEngine<T extends BaseIntent> {
  /** Analyze a single event and produce an intent. P95 target: < 100 ms. */
  analyze(event: IntentEvent): Future<T>;

  /** Analyze a batch of events. Implementations may parallelize internally. */
  analyzeBatch(events: IntentEvent[]): Future<T[]>;

  /**
   * Retrieve the stored explanation for a previously computed intent.
   * Used by Hermes and the Intent Center UI for drill-down views.
   */
  explain(intentId: string): Future<Explanation>;
}

// ---------------------------------------------------------------------------
// Helper: create a resolved future (useful in tests and stubs)
// ---------------------------------------------------------------------------

/**
 * Creates an immediately-resolved IntentFuture.
 * Useful for rule-based engines where computation is synchronous.
 */
export function resolvedFuture<T>(value: T): Future<T> {
  return new IntentFuture<T>((resolve, _reject, progress) => {
    progress(100);
    resolve(value);
  });
}

/**
 * Creates an immediately-rejected IntentFuture.
 * Useful in stub implementations and error propagation.
 */
export function rejectedFuture<T>(error: Error): Future<T> {
  return new IntentFuture<T>((_resolve, reject) => {
    reject(error);
  });
}
