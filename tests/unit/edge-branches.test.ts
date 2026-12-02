/**
 * Fallbacks and implicit-else paths that vitest 4's per-node coverage
 * reports separately.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createStore } from '../../src/store.js';
import { logger } from '../../src/plugins/logger.js';
import {
  combineSlices,
  createNamespacedSlice,
  createSlice,
  resetSlices,
} from '../../src/slices.js';
import { createWithMiddleware, middlewareCompat } from '../../src/compat/middleware.js';
import { subscribeWithOptions, subscribeToMany, subscribeOnce } from '../../src/subscribe.js';
import type { Store } from '../../src/types.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function fakeLogConsole() {
  return {
    log: vi.fn(),
    group: vi.fn(),
    groupCollapsed: vi.fn(),
    groupEnd: vi.fn(),
  } as unknown as Console &
    Record<'log' | 'group' | 'groupCollapsed' | 'groupEnd', ReturnType<typeof vi.fn>>;
}

/** Install a plugin on a stand-in store and return its subscriber. */
function captureSubscriber(plugin: ReturnType<typeof logger<any>>) {
  let subscriber: ((state: unknown, prev: unknown) => void) | undefined;
  plugin.install({
    subscribe: (fn: (state: unknown, prev: unknown) => void) => {
      subscriber = fn;
      return () => {};
    },
  } as unknown as Store<any>);
  return subscriber!;
}

describe('logger diffs', () => {
  it('diffs primitive and null states', () => {
    for (const colors of [true, false]) {
      const out = fakeLogConsole();
      const notify = captureSubscriber(logger({ logger: out, colors, timestamp: false }));
      notify(2, 1);
      notify(1, 1);
      notify(null, { a: 1 });
      notify(null, null);
      const diffCalls = out.log.mock.calls.filter((c) => String(c[0]).includes('value'));
      expect(diffCalls).toHaveLength(2);
    }
  });

  it('logs without a diff and with expanded groups', () => {
    for (const colors of [true, false]) {
      const out = fakeLogConsole();
      const notify = captureSubscriber(
        logger({ logger: out, colors, diff: false, collapsed: false })
      );
      notify({ a: 2 }, { a: 1 });
      expect(out.group).toHaveBeenCalledTimes(1);
      expect(out.groupCollapsed).not.toHaveBeenCalled();
      expect(out.log.mock.calls.some((c) => String(c[0]).includes('diff'))).toBe(false);
    }
  });
});

describe('combineSlices', () => {
  it('lets the first-pass set/get reach the real store and exposes a placeholder store', () => {
    let firstSet: ((p: any) => void) | undefined;
    let firstGet: (() => any) | undefined;
    let placeholder: Store<any> | undefined;
    const slice = createSlice('counter', (set: any, get: any, store: any) => {
      if (!firstSet) {
        firstSet = set;
        firstGet = get;
        placeholder = store;
        expect(get()).toEqual({});
        set({ ignored: true });
      }
      return { count: 0 };
    });
    const store = combineSlices(slice) as unknown as Store<{ count: number }>;

    expect(placeholder!.getState()).toEqual({ count: 0 });
    placeholder!.setState({} as never);
    placeholder!.merge({} as never);
    placeholder!.reset();
    placeholder!.subscribe(() => {})();
    expect(placeholder!.use({} as never)).toBe(placeholder);
    placeholder!.destroy();

    firstSet!({ count: 1 });
    expect(store.getState().count).toBe(1);
    firstSet!((s: { count: number }) => ({ count: s.count + 1 }));
    expect(firstGet!().count).toBe(2);
  });

  it('namespaced slices start from an empty namespace and accept updater functions', () => {
    let nsSet: ((p: any) => void) | undefined;
    let nsGet: (() => any) | undefined;
    const settings = createNamespacedSlice('settings', (set, get) => {
      nsSet = set;
      nsGet = get;
      return { theme: 'dark' };
    });
    const store = combineSlices(settings) as unknown as Store<any>;
    store.setState({ settings: undefined });
    expect(nsGet!()).toEqual({});
    nsSet!((current: any) => ({ theme: current.theme ?? 'light' }));
    expect(store.getState().settings).toEqual({ theme: 'light' });
  });

  it('resetSlices does nothing for unknown slice names', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = combineSlices(createSlice('a', () => ({ a: 1 }))) as unknown as Store<{
      a: number;
    }>;
    store.setState({ a: 5 });
    resetSlices(store, 'missing');
    expect(store.getState().a).toBe(5);
    expect(warn).toHaveBeenCalled();
  });
});

describe('createWithMiddleware', () => {
  it('lets the creator-time set replace or merge state after initialisation', () => {
    let creatorSet: any;
    const api = createWithMiddleware<{ a: number; b?: number }>((set) => {
      creatorSet = set;
      return { a: 1 };
    });
    creatorSet((s: { a: number }) => ({ a: s.a + 1 }), true);
    expect(api.getState()).toMatchObject({ a: 2 });
    creatorSet({ b: 3 }, true);
    expect(api.getState().b).toBe(3);
    creatorSet({ a: 9 });
    expect(api.getState()).toMatchObject({ a: 9, b: 3 });
  });

  it('throws when set or get is used before initialisation', () => {
    expect(() =>
      createWithMiddleware((set) => {
        set({});
        return {};
      })
    ).toThrow('Store not initialized');
    expect(() =>
      createWithMiddleware((_set, get) => {
        get();
        return {};
      })
    ).toThrow('Store not initialized');
  });
});

describe('middlewareCompat', () => {
  it('ignores middleware results that only contain functions or unchanged values', () => {
    const unchanged = createStore({ count: 1 });
    const mergeUnchanged = vi.spyOn(unchanged, 'merge');
    unchanged.use(
      middlewareCompat<any>((creator) => (set, get, api) => ({
        ...creator(set, get, api),
        helper: () => 1,
      }))
    );
    expect(mergeUnchanged).not.toHaveBeenCalled();

    const onlyFunctions = createStore({ count: 1 });
    const mergeFunctions = vi.spyOn(onlyFunctions, 'merge');
    onlyFunctions.use(middlewareCompat<any>(() => () => ({ helper: () => 1 })));
    expect(mergeFunctions).not.toHaveBeenCalled();
  });
});

describe('subscription helpers', () => {
  it('debounce restarts its timer and throttle replays the latest call', () => {
    vi.useFakeTimers();
    const store = createStore({ n: 0 });
    const debounced = vi.fn();
    const stopDebounce = subscribeWithOptions(store, (s) => s.n, debounced, { debounce: 50 });
    store.setState({ n: 1 });
    store.setState({ n: 2 });
    vi.advanceTimersByTime(60);
    expect(debounced).toHaveBeenCalledTimes(1);
    stopDebounce();

    const throttled = vi.fn();
    const stopThrottle = subscribeWithOptions(store, (s) => s.n, throttled, { throttle: 50 });
    store.setState({ n: 3 });
    store.setState({ n: 4 });
    store.setState({ n: 5 });
    vi.advanceTimersByTime(60);
    expect(throttled).toHaveBeenLastCalledWith(5, expect.anything());
    store.setState({ n: 6 });
    stopThrottle();
    stopThrottle();
  });

  it('subscribeToMany skips missing selectors and subscribeOnce fires once', () => {
    const store = createStore({ a: 1, b: 2 });
    const listener = vi.fn();
    const stop = subscribeToMany(store, { a: (s) => s.a, b: undefined as any }, listener);
    store.setState({ a: 2 });
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ a: 2 }), expect.anything());
    stop();

    const once = vi.fn();
    subscribeOnce(store, (s) => s.a, once, { fireImmediately: true });
    store.setState({ a: 3 });
    expect(once).toHaveBeenCalledTimes(1);
  });
});

describe('effects plugin edge cases', () => {
  it('reports errors to console with and without names, skips holes and exposes utils', async () => {
    const { effects, createSimpleEffect } = await import('../../src/plugins/effects.js');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const seen: unknown[] = [];
    const store = createStore({ n: 0 });
    store.use(
      effects({
        effects: [
          undefined as any,
          {
            name: 'named',
            selector: (s: { n: number }) => s.n,
            effect: () => {
              throw new Error('named boom');
            },
          },
          {
            selector: (s: { n: number }) => s.n,
            effect: () => {
              throw new Error('anonymous boom');
            },
          },
          createSimpleEffect<{ n: number }>((state, _prev, utils) => {
            seen.push(
              (utils.getState() as { n: number }).n,
              utils.onlyIfActive(() => 'active')
            );
            utils.cancel();
            seen.push(utils.onlyIfActive(() => 'active'));
            expect(state.n).toBe((utils.getState() as { n: number }).n);
          }),
        ],
      })
    );
    store.setState({ n: 1 });
    expect(error).toHaveBeenCalledWith("Effect error in 'named':", expect.any(Error));
    expect(error).toHaveBeenCalledWith('Effect error:', expect.any(Error));
    expect(seen).toEqual([1, 'active', undefined]);
    store.destroy();
  });

  it('restarts the debounce timer, ignores runs after destroy and reports non-abort errors of cancelled runs', async () => {
    vi.useFakeTimers();
    const { effects } = await import('../../src/plugins/effects.js');
    const onError = vi.fn();
    const runs: number[] = [];
    const store = createStore({ n: 0 });
    store.use(
      effects({
        onError,
        effects: [
          {
            selector: (s: { n: number }) => s.n,
            debounce: 20,
            effect: (n: number) => void runs.push(n),
          },
          {
            name: 'cancelled',
            selector: (s: { n: number }) => s.n,
            effect: async (_n: number, _p: number, utils) => {
              utils.cancel();
              throw new Error('not an abort');
            },
          },
        ],
      })
    );
    store.setState({ n: 1 });
    store.setState({ n: 2 });
    await vi.advanceTimersByTimeAsync(30);
    expect(runs).toEqual([2]);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'not an abort' }),
      'cancelled'
    );

    // a pending debounced run fires after the plugin was destroyed
    store.setState({ n: 3 });
    const destroyAll = (store as any).__effectsCleanup as () => void;
    const pending = vi.getTimerCount();
    destroyAll();
    destroyAll();
    expect(pending).toBeGreaterThan(0);
    await vi.advanceTimersByTimeAsync(30);
    expect(runs).toEqual([2]);
  });
});

describe('testing helpers', () => {
  it('spyOnStore exposes the last change, resolves immediately and times out', async () => {
    const { spyOnStore, flushMicrotasks } = await import('../../src/testing.js');
    const store = createStore({ n: 0 });
    const spy = spyOnStore(store);
    await flushMicrotasks(() => store.setState({ n: 1 }));
    await flushMicrotasks();
    expect(spy.lastChange()?.state.n).toBe(1);
    await expect(spy.waitForChanges(0)).resolves.toEqual([]);

    vi.useFakeTimers();
    const never = spy.waitFor((s) => s.n === 99, 50);
    const neverChanges = spy.waitForChanges(5, 50);
    const pending = spy.waitFor((s) => s.n === 2, 1000);
    store.setState({ n: 1.5 });
    store.setState({ n: 2 });
    await expect(pending).resolves.toMatchObject({ n: 2 });
    vi.advanceTimersByTime(60);
    await expect(never).rejects.toThrow('waitFor timeout after 50ms');
    await expect(neverChanges).rejects.toThrow('waitForChanges timeout after 50ms');
    spy.unsubscribe();
  });
});

describe('useShallow', () => {
  it('compares selected values shallowly, including non-objects and different key counts', async () => {
    const { renderHook } = await import('@testing-library/react');
    const { useShallow } = await import('../../src/react.js');
    const values: any[] = [{ a: 1 }, { a: 1 }, { a: 1, b: 2 }, 5, null, { a: 1 }];
    let i = 0;
    const { result } = renderHook(() => useShallow((_s: unknown) => values[i]));
    const select = result.current;
    const first = select(null);
    i++;
    expect(select(null)).toBe(first);
    i++;
    expect(select(null)).toEqual({ a: 1, b: 2 });
    i++;
    expect(select(null)).toBe(5);
    i++;
    expect(select(null)).toBeNull();
    i++;
    expect(select(null)).toEqual({ a: 1 });
  });
});
