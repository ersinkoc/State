/**
 * Regressions (1.5.3):
 * - shallowEqual (the default equality of selector subscriptions) and deepEqual treated
 *   every Date, Map, Set and RegExp as equal to any other one, and {} as equal to [].
 * - createLogger / createSubscriber presets were replaced by options passed as undefined.
 * - Infinite timeouts (waitForFederated, spyOnStore().waitFor / waitForChanges) rejected
 *   after ~1 ms, because timers clamp Infinity and delays above 2^31-1 ms.
 */
import { describe, it, expect, vi } from 'vitest';
import {
  createStore,
  createLogger,
  createSubscriber,
  createFederation,
  deepEqual,
  shallowEqual,
  spyOnStore,
  waitForFederated,
} from '../../src/index.js';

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

describe('presets and options passed as undefined', () => {
  it('createLogger keeps a preset option when the same option is passed as undefined', () => {
    const log = vi.fn();
    const sink = {
      debug: log,
      info: log,
      log,
      warn: log,
      error: log,
      group: log,
      groupCollapsed: log,
      groupEnd: log,
    };
    const prodLogger = createLogger<{ n: number }>({
      enabled: false,
      logger: sink as unknown as Console,
    });
    const store = createStore({ n: 0 }).use(prodLogger({ name: 'Counter', enabled: undefined }));
    store.setState({ n: 1 });
    expect(log).not.toHaveBeenCalled();
  });

  it('createSubscriber keeps a preset debounce when debounce is passed as undefined', () => {
    vi.useFakeTimers();
    try {
      const store = createStore({ n: 0 });
      const calls: number[] = [];
      const debounced = createSubscriber<{ n: number }>({ debounce: 100 });
      const off = debounced(
        store,
        (s) => s.n,
        (n) => calls.push(n),
        { debounce: undefined }
      );
      store.setState({ n: 1 });
      store.setState({ n: 2 });
      expect(calls).toEqual([]);
      vi.advanceTimersByTime(100);
      expect(calls).toEqual([2]);
      off();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('infinite timeouts', () => {
  it('waitForFederated and spyOnStore waits with timeout Infinity keep waiting', async () => {
    vi.useFakeTimers();
    try {
      const a = createStore({ ready: false });
      const federation = createFederation({ a });
      const spy = spyOnStore(a);
      const results: string[] = [];
      const track = (name: string, promise: Promise<unknown>) =>
        promise.then(
          () => results.push(`${name} resolved`),
          () => results.push(`${name} rejected`)
        );
      const all = Promise.all([
        track(
          'federated',
          waitForFederated(federation, (s) => s.a.ready, Infinity)
        ),
        track(
          'waitFor',
          spy.waitFor((s) => s.ready, Infinity)
        ),
        track('waitForChanges', spy.waitForChanges(1, Infinity)),
      ]);
      await vi.advanceTimersByTimeAsync(1000);
      expect(results).toEqual([]);
      a.setState({ ready: true });
      await vi.advanceTimersByTimeAsync(20);
      await all;
      expect(results.sort()).toEqual([
        'federated resolved',
        'waitFor resolved',
        'waitForChanges resolved',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});
