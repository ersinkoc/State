import { compareObjects } from './compare-objects.js';

/**
 * Shallow equality check for two values.
 *
 * Uses Object.is for comparison, which handles NaN correctly
 * and distinguishes between +0 and -0.
 *
 * @param a - First value
 * @param b - Second value
 * @returns true if values are shallowly equal
 *
 * @example
 * ```typescript
 * shallowEqual(1, 1); // true
 * shallowEqual({ a: 1 }, { a: 1 }); // true
 * shallowEqual({ a: 1 }, { a: 2 }); // false
 * shallowEqual(NaN, NaN); // true
 * ```
 */
export function shallowEqual(a: unknown, b: unknown): boolean {
  // Object.is handles NaN and -0/+0 correctly
  if (Object.is(a, b)) {
    return true;
  }

  // If either is not an object (or is null), not equal
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }

  // Date, RegExp, Map and Set keep their contents outside own keys, and objects of
  // different kinds ({} vs [] or a Map) are never equal.
  const special = compareObjects(a, b, Object.is);
  if (special !== undefined) {
    return special;
  }

  // Compare keys
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);

  if (keysA.length !== keysB.length) {
    return false;
  }

  for (const key of keysA) {
    if (!keysB.includes(key) || !Object.is((a as any)[key], (b as any)[key])) {
      return false;
    }
  }

  return true;
}
