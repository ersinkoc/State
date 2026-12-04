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
