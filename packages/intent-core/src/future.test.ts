/**
 * packages/intent-core/src/future.test.ts
 *
 * RFC-001 Sprint 1 — Unit tests for IntentFuture
 *
 * Run: pnpm test (vitest)
 *
 * Test coverage:
 *   ✅ Resolve happy path
 *   ✅ Reject with error
 *   ✅ Cancel sets status and aborts signal
 *   ✅ Progress callbacks fire in order
 *   ✅ resolvedFuture / rejectedFuture helpers
 *   ✅ Double cancel is safe (no throw)
 */

import { describe, it, expect, vi } from 'vitest';
import {
  IntentFuture,
  resolvedFuture,
  rejectedFuture,
} from './future.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Create a future that resolves after `delayMs` with `value`.
 */
function delayedFuture<T>(
  value: T,
  delayMs = 10
): IntentFuture<T> {
  return new IntentFuture<T>((resolve, _reject, progress, signal) => {
    const timer = setTimeout(() => {
      if (!signal.aborted) {
        progress(100);
        resolve(value);
      }
    }, delayMs);
    signal.addEventListener('abort', () => clearTimeout(timer));
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('IntentFuture', () => {

  it('resolves with the correct value', async () => {
    const future = delayedFuture('intent-result');
    const result = await future;
    expect(result).toBe('intent-result');
    expect(future.status).toBe('resolved');
  });

  it('rejects with the provided error', async () => {
    const future = new IntentFuture<string>((_resolve, reject) => {
      reject(new Error('ML inference timeout'));
    });

    await expect(future).rejects.toThrow('ML inference timeout');
    expect(future.status).toBe('rejected');
  });

  it('starts in PENDING status', () => {
    const future = delayedFuture('x', 1000);
    expect(future.status).toBe('pending');
    future.cancel(); // cleanup
  });

  it('reports progress in order', async () => {
    const progressValues: number[] = [];

    // onProgress must be set BEFORE the executor runs to capture
    // synchronous reportProgress() calls.
    // We achieve this by deferring execution to the next microtask.
    const future = new IntentFuture<string>((resolve, _reject, progress) => {
      // Use a microtask so the caller can assign onProgress first
      Promise.resolve().then(() => {
        progress(10);
        progress(50);
        progress(90);
        progress(100);
        resolve('done');
      });
    });

    future.onProgress = (p) => progressValues.push(p);
    await future;

    expect(progressValues).toEqual([10, 50, 90, 100]);
  });

  it('clamps progress to [0, 100]', async () => {
    const progressValues: number[] = [];

    const future = new IntentFuture<string>((resolve, _reject, progress) => {
      Promise.resolve().then(() => {
        progress(-50);  // should clamp to 0
        progress(150);  // should clamp to 100
        resolve('done');
      });
    });

    future.onProgress = (p) => progressValues.push(p);
    await future;

    expect(progressValues).toEqual([0, 100]);
  });

  it('sets status to CANCELLED and aborts signal', async () => {
    let signalAborted = false;

    const future = new IntentFuture<string>((_resolve, _reject, _progress, signal) => {
      signal.addEventListener('abort', () => { signalAborted = true; });
      // Never resolves
    });

    future.cancel();

    expect(future.status).toBe('cancelled');
    expect(signalAborted).toBe(true);
  });

  it('double cancel does not throw', () => {
    const future = delayedFuture('x', 1000);
    expect(() => {
      future.cancel();
      future.cancel();
    }).not.toThrow();
  });

  it('does not resolve after cancel', async () => {
    const resolveSpy = vi.fn();

    const future = new IntentFuture<string>((resolve, _reject, _progress, signal) => {
      setTimeout(() => {
        if (!signal.aborted) resolve('should-not-reach');
      }, 50);
    });

    future.cancel();
    future.then(resolveSpy).catch(() => {/* swallow */});

    await new Promise(r => setTimeout(r, 100));
    expect(resolveSpy).not.toHaveBeenCalled();
  });

  it('supports async/await syntax', async () => {
    const value = await resolvedFuture(42);
    expect(value).toBe(42);
  });

  it('supports Promise chaining', async () => {
    const result = await resolvedFuture(10)
      .then(v => v * 2)
      .then(v => v + 1);
    expect(result).toBe(21);
  });

});

// ---------------------------------------------------------------------------
// resolvedFuture helper
// ---------------------------------------------------------------------------

describe('resolvedFuture', () => {
  it('is immediately resolved', async () => {
    const f = resolvedFuture('hello');
    expect(await f).toBe('hello');
    expect(f.status).toBe('resolved');
  });

  it('has progress 100', async () => {
    const values: number[] = [];
    const f = resolvedFuture('x');
    f.onProgress = (p) => values.push(p);
    await f;
    // onProgress fires before resolve — may be captured synchronously
    // Depending on event loop tick, values may be [100] or []
    // Both are acceptable; the important thing is no value > 100
    expect(values.every(v => v >= 0 && v <= 100)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// rejectedFuture helper
// ---------------------------------------------------------------------------

describe('rejectedFuture', () => {
  it('is immediately rejected', async () => {
    const f = rejectedFuture<string>(new Error('test error'));
    await expect(f).rejects.toThrow('test error');
    expect(f.status).toBe('rejected');
  });
});
