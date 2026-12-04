/**
 * Internal helpers (not part of the public API).
 */

/** Largest delay setTimeout honours; larger values (and Infinity) fire after ~1 ms. */
const MAX_TIMER_DELAY = 2_147_483_647;

/**
 * Copy of `options` without undefined-valued keys, so spreading it over defaults
 * keeps the defaults for options passed explicitly as `undefined`.
 */
export function withoutUndefined<T extends object>(options: T): Partial<T> {
  const result: Partial<T> = {};
  for (const key of Object.keys(options) as (keyof T)[]) {
    if (options[key] !== undefined) result[key] = options[key];
  }
  return result;
}

/**
 * Start a timeout timer, or none for an infinite timeout (`Infinity` means "never").
 * Finite delays above the timer limit are capped to it.
 */
export function setTimeoutUnlessInfinite(
  callback: () => void,
  ms: number
): ReturnType<typeof setTimeout> | undefined {
  if (ms === Infinity) return undefined;
  return setTimeout(callback, Math.min(ms, MAX_TIMER_DELAY));
}

// Declared locally so the source does not depend on Node typings.
declare const process: { env: Record<string, string | undefined> };

/**
 * Whether development-only warnings are enabled: everywhere except
 * `NODE_ENV=production`. `process.env.NODE_ENV` is written out in full so
 * bundlers can replace it; without `process` (and no replacement) it is off.
 */
export function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
}

/**
 * Call a user callback (listener, plugin hook). Its synchronous throw, or the
 * rejection of a promise it returns, goes to `onError`, so an `async` callback
 * reports its errors the same way as a synchronous one.
 */
export function callSafely(fn: () => unknown, onError: (error: unknown) => void): void {
  try {
    const result = fn();
    if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
      (result as PromiseLike<unknown>).then(undefined, onError);
    }
  } catch (error) {
    onError(error);
  }
}
