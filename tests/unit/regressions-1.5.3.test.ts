/**
 * Regressions (1.5.3):
 * - shallowEqual (the default equality of selector subscriptions) and deepEqual treated
 *   every Date, Map, Set and RegExp as equal to any other one, and {} as equal to [].
 */
import { describe, it, expect } from 'vitest';
import { createStore, deepEqual, shallowEqual } from '../../src/index.js';

describe('equality of Date, Map, Set and RegExp values', () => {
  it('selector subscriptions notice a changed Date, Map or Set (default equality)', () => {
    const store = createStore({ day: new Date(0), tags: new Map([['a', 1]]), ids: new Set([1]) });
    const calls: string[] = [];
    store.subscribe(
      (s) => s.day,
      () => calls.push('day')
    );
    store.subscribe(
      (s) => s.tags,
      () => calls.push('tags')
    );
    store.subscribe(
      (s) => s.ids,
      () => calls.push('ids')
    );
    store.setState({ day: new Date(1) });
    store.setState({ tags: new Map([['a', 2]]) });
    store.setState({ ids: new Set([2]) });
    // New instances with the same contents are still equal
    store.setState({ day: new Date(1), tags: new Map([['a', 2]]), ids: new Set([2]) });
    expect(calls).toEqual(['day', 'tags', 'ids']);
  });

  it('shallowEqual compares contents and kinds', () => {
    expect(shallowEqual(new Date(1), new Date(2))).toBe(false);
    expect(shallowEqual(new Date(1), new Date(1))).toBe(true);
    expect(shallowEqual(new Map([['a', 1]]), new Map([['a', 2]]))).toBe(false);
    expect(shallowEqual(new Set([1]), new Set([2]))).toBe(false);
    expect(shallowEqual({}, [])).toBe(false);
  });

  it('deepEqual compares contents and kinds', () => {
    expect(deepEqual({ d: new Date(1) }, { d: new Date(2) })).toBe(false);
    expect(deepEqual(new Map([['a', { x: 1 }]]), new Map([['a', { x: 1 }]]))).toBe(true);
    expect(deepEqual(new Map([['a', 1]]), new Map([['a', 2]]))).toBe(false);
    expect(deepEqual(/a/, /b/)).toBe(false);
    expect(deepEqual({}, new Map([['a', 1]]))).toBe(false);
  });
});
