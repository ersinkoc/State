/**
 * Compares two objects whose contents are not (only) in own enumerable keys.
 *
 * Returns `false` for objects with different prototypes (`{}` vs `[]`, a plain object vs a
 * `Map`), the result for `Date` (time value), `RegExp` (source and flags), `Map` (same
 * keys, values compared with `equal`) and `Set` (same members), and `undefined` when the
 * caller should compare own keys as usual.
 *
 * @internal
 */
export function compareObjects(
  a: object,
  b: object,
  equal: (x: unknown, y: unknown) => boolean
): boolean | undefined {
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) {
    return false;
  }
  if (a instanceof Date) {
    return Object.is(a.getTime(), (b as Date).getTime());
  }
  if (a instanceof RegExp) {
    return a.source === (b as RegExp).source && a.flags === (b as RegExp).flags;
  }
  if (a instanceof Map) {
    const other = b as Map<unknown, unknown>;
    if (a.size !== other.size) return false;
    for (const [key, value] of a) {
      if (!other.has(key) || !equal(value, other.get(key))) return false;
    }
    return true;
  }
  if (a instanceof Set) {
    const other = b as Set<unknown>;
    if (a.size !== other.size) return false;
    for (const value of a) {
      if (!other.has(value)) return false;
    }
    return true;
  }
  return undefined;
}
