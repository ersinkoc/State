/**
 * Regression tests for defects found during the 1.3.0 hardening pass.
 * Every test here failed against 1.2.0.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import React, { StrictMode } from 'react';
import { render, renderHook, act } from '@testing-library/react';
import {
  createStore,
  batch,
  produce,
  immer,
  sync,
  persist,
  devtools,
  effects,
  createEffect,
  computed,
  combineComputed,
  selector,
  subscribeOnce,
  createMockStorage,
  deepClone,
  deepMerge,
  useStore,
  useCreateStore,
  createFederation,
} from '../../src/index.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('README quick start: inline $actions', () => {
  it('exposes inline actions on the state object as well as on the store', () => {
    const store = createStore({
      count: 0,
      $increment: (state: { count: number }) => ({ count: state.count + 1 }),
    });

    store.getState().increment();
    expect(store.getState().count).toBe(1);
    store.increment();
    expect(store.getState().count).toBe(2);
    // the action survives updates and resets
    store.setState({ count: 10 });
    store.reset();
    expect(typeof store.getState().increment).toBe('function');
    expect(store.getState().count).toBe(0);
  });

  it('exposes separate actions with arguments and async actions', async () => {
    const store = createStore(
      { items: [] as string[], loading: false },
      {
        add: (state, item: string) => ({ items: [...state.items, item] }),
        load: async () => ({ loading: true }),
      }
    );
    store.getState().add('a');
    store.add('b');
    expect(store.getState().items).toEqual(['a', 'b']);
    await store.load();
    expect(store.getState().loading).toBe(true);
  });
});

describe('batch (public export)', () => {
  it('delivers a single notification for several updates', () => {
    const store = createStore({ a: 0, b: 0 });
    const listener = vi.fn();
    store.subscribe(listener);

    batch(() => {
      store.setState({ a: 1 });
      store.setState({ b: 2 });
    });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ a: 1, b: 2 }, { a: 0, b: 0 });
  });
});

describe('subscriber semantics', () => {
  it('delivers nested updates in order so selector listeners end on the latest value', () => {
    const store = createStore({ v: 0 });
    const seen: number[] = [];
    store.subscribe(() => {
      if (store.getState().v === 1) store.setState({ v: 2 });
    });
    store.subscribe(
      (s) => s.v,
      (v) => seen.push(v)
    );

    store.setState({ v: 1 });

    expect(seen).toEqual([1, 2]);
  });

  it('delivers nested updates in order to plain listeners', () => {
    const store = createStore({ v: 0 });
    const seen: number[] = [];
    store.subscribe(() => {
      if (store.getState().v === 1) store.setState({ v: 2 });
    });
    store.subscribe((s) => seen.push(s.v));

    store.setState({ v: 1 });

    expect(seen).toEqual([1, 2]);
  });

  it('a selector that throws does not stop other listeners or escape setState', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = createStore<{ v: { a: number } | null }>({ v: { a: 1 } });
    const plain = vi.fn();
    const selected = vi.fn();
    store.subscribe(
      (s) => s.v!.a,
      () => {}
    );
    store.subscribe((s) => s.v, selected);
    store.subscribe(plain);

    expect(() => store.setState({ v: null })).not.toThrow();
    expect(plain).toHaveBeenCalledTimes(1);
    expect(selected).toHaveBeenCalledTimes(1);
  });

  it('each selector subscription keeps its own equality function', () => {
    const store = createStore({ o: { a: 1 } });
    const sel = (s: { o: { a: number } }) => s.o;
    const always = vi.fn();
    store.subscribe(sel, () => {});
    store.subscribe(sel, always, () => false);

    store.setState({ o: { a: 1 } });
    store.setState({ o: { a: 1 } });

    expect(always).toHaveBeenCalledTimes(2);
  });

  it('a listener added during notification is not called for that change', () => {
    const store = createStore({ v: 0 });
    const late = vi.fn();
    let added = false;
    store.subscribe(() => {
      if (!added) {
        added = true;
        store.subscribe(late);
      }
    });

    store.setState({ v: 1 });
    expect(late).not.toHaveBeenCalled();
    store.setState({ v: 2 });
    expect(late).toHaveBeenCalledTimes(1);
  });

  it('a listener removed during notification is not called afterwards', () => {
    const store = createStore({ v: 0 });
    const second = vi.fn();
    let unsubSecond = () => {};
    store.subscribe(() => unsubSecond());
    unsubSecond = store.subscribe(second);

    store.setState({ v: 1 });
    expect(second).not.toHaveBeenCalled();
  });

  it('subscribeOnce with fireImmediately fires exactly once', () => {
    const store = createStore({ a: 0 });
    const listener = vi.fn();
    subscribeOnce(store, (s) => s.a, listener, { fireImmediately: true });
    store.setState({ a: 1 });
    store.setState({ a: 2 });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('prototype pollution', () => {
  it('persist hydration ignores __proto__ keys', () => {
    const storage = createMockStorage();
    storage.setItem('k', '{"state":{"__proto__":{"isAdmin":true},"a":2},"version":0}');
    const store = createStore({ a: 1 }).use(persist({ key: 'k', storage }));

    const state = store.getState() as Record<string, unknown>;
    expect(state.a).toBe(2);
    expect(state.isAdmin).toBeUndefined();
    expect(Object.getPrototypeOf(state)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  it('merge/deepMerge/deepClone never change prototypes', () => {
    const payload = JSON.parse('{"__proto__":{"x":1},"constructor":{"prototype":{"y":1}}}');
    const store = createStore<Record<string, unknown>>({ a: 1 });
    store.merge(payload);
    expect(store.getState().x).toBeUndefined();
    expect(Object.getPrototypeOf(store.getState())).toBe(Object.prototype);

    const merged = deepMerge({ a: 1 } as Record<string, unknown>, payload) as Record<
      string,
      unknown
    >;
    expect(merged.x).toBeUndefined();
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);

    const cloned = deepClone(payload) as Record<string, unknown>;
    expect(cloned.x).toBeUndefined();
    expect(Object.getPrototypeOf(cloned)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect(({} as Record<string, unknown>).y).toBeUndefined();
  });

  it('setState with a parsed __proto__ key followed by reset/merge keeps the prototype', () => {
    const store = createStore<Record<string, unknown>>({ a: 1 });
    store.setState(JSON.parse('{"__proto__":{"x":1}}'));
    store.merge({ a: 2 });
    expect(store.getState().x).toBeUndefined();
  });
});

describe('persist', () => {
  it('reports storage quota errors from the default storage through onPersistError', () => {
    const quota = new Error('QuotaExceededError');
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw quota;
    });
    const onPersistError = vi.fn();
    const store = createStore({ a: 1 }).use(persist({ key: 'quota-test', onPersistError }));
    store.setState({ a: 2 });
    expect(setItem).toHaveBeenCalled();
    expect(onPersistError).toHaveBeenCalledWith(quota);
  });
});

describe('immer / produce', () => {
  it('keeps nested changes', () => {
    const base = { user: { name: 'a', tags: ['x'] }, other: { n: 1 } };
    const next = produce(base, (draft) => {
      draft.user.name = 'b';
    });
    expect(next.user.name).toBe('b');
    expect(base.user.name).toBe('a');
    // structural sharing for untouched branches
    expect(next.other).toBe(base.other);
    expect(next.user.tags).toBe(base.user.tags);
  });

  it('does not mutate arrays of the base state', () => {
    const base = { items: [1], list: [{ done: false }] };
    const next = produce(base, (draft) => {
      draft.items.push(2);
      draft.list[0]!.done = true;
    });
    expect(base.items).toEqual([1]);
    expect(base.list[0]!.done).toBe(false);
    expect(next.items).toEqual([1, 2]);
    expect(next.list[0]!.done).toBe(true);
  });

  it('immer plugin still accepts updaters that return a partial', () => {
    const store = createStore({ count: 0 }).use(immer());
    store.setState((s) => ({ count: s.count + 1 }));
    expect(store.getState().count).toBe(1);
    (store.setState as (fn: (d: { count: number }) => void) => void)((draft) => {
      draft.count += 1;
    });
    expect(store.getState().count).toBe(2);
  });
});

describe('sync', () => {
  it('broadcasts local changes to other instances on the channel', async () => {
    const channel = `sync-regression-${Math.random()}`;
    const a = createStore({ n: 0, $inc: (s: { n: number }) => ({ n: s.n + 1 }) }).use(
      sync({ channel })
    );
    const b = createStore({ n: 0, $inc: (s: { n: number }) => ({ n: s.n + 1 }) }).use(
      sync({ channel })
    );
    await sleep(30);
    a.setState({ n: 5 });
    await sleep(60);
    expect(b.getState().n).toBe(5);
    // no echo loop: a still has 5 and b's actions survived
    expect(a.getState().n).toBe(5);
    expect(typeof b.getState().inc).toBe('function');
    a.destroy();
    b.destroy();
  });
});

describe('effects', () => {
  it('marks superseded async runs inactive, aborts them and ignores their writes', async () => {
    const log: string[] = [];
    const signals: AbortSignal[] = [];
    const store = createStore({ q: '', r: '' }).use(
      effects({
        effects: [
          createEffect(
            'search',
            (s: { q: string }) => s.q,
            async (q, _prev, utils) => {
              signals.push(utils.signal);
              await sleep(q === 'slow' ? 60 : 10);
              log.push(`${q}:${utils.isActive()}`);
              utils.setState({ r: q });
            }
          ),
        ],
      })
    );

    store.setState({ q: 'slow' });
    await sleep(5);
    store.setState({ q: 'fast' });
    await sleep(120);

    expect(store.getState().r).toBe('fast');
    expect(log).toEqual(['fast:true', 'slow:false']);
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
    store.destroy();
  });

  it('runs effect cleanups and cancels pending debounced runs on destroy', async () => {
    const cleanup = vi.fn();
    const debounced = vi.fn();
    const store = createStore({ a: 0, b: 0 }).use(
      effects({
        effects: [
          createEffect(
            'c',
            (s: { a: number; b: number }) => s.a,
            () => cleanup,
            { fireImmediately: true }
          ),
          createEffect('d', (s: { a: number; b: number }) => s.b, debounced, { debounce: 20 }),
        ],
      })
    );
    store.setState({ b: 1 });
    store.destroy();
    await sleep(50);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(debounced).not.toHaveBeenCalled();
  });

  it('runs the cleanup returned by a superseded async run', async () => {
    const cleanups: string[] = [];
    const store = createStore({ q: '' }).use(
      effects({
        effects: [
          createEffect(
            'e',
            (s: { q: string }) => s.q,
            async (q) => {
              await sleep(q === 'slow' ? 40 : 5);
              return () => cleanups.push(q);
            }
          ),
        ],
      })
    );
    store.setState({ q: 'slow' });
    store.setState({ q: 'fast' });
    await sleep(80);
    expect(cleanups).toEqual(['slow']);
    store.destroy();
    expect(cleanups).toEqual(['slow', 'fast']);
  });
});

describe('devtools', () => {
  afterEach(() => {
    delete (globalThis as { __REDUX_DEVTOOLS_EXTENSION__?: unknown }).__REDUX_DEVTOOLS_EXTENSION__;
  });

  it('time travel applies the state DevTools sends and does not record it as a new action', () => {
    let handler: (message: unknown) => void = () => {};
    const send = vi.fn();
    const unsubscribe = vi.fn();
    (window as unknown as { __REDUX_DEVTOOLS_EXTENSION__: unknown }).__REDUX_DEVTOOLS_EXTENSION__ =
      {
        connect: () => ({
          init: vi.fn(),
          send,
          subscribe: (h: (message: unknown) => void) => {
            handler = h;
            return unsubscribe;
          },
        }),
      };
    const store = createStore({ count: 0 }).use(devtools());
    store.setState({ count: 1 });
    store.setState({ count: 2 });
    store.setState({ count: 3 });
    send.mockClear();

    handler({
      type: 'DISPATCH',
      payload: { type: 'JUMP_TO_STATE', index: 1, actionId: 1 },
      state: JSON.stringify({ count: 1 }),
    });
    expect(store.getState().count).toBe(1);
    expect(send).not.toHaveBeenCalled();

    // without a serialized state, index 0 is the initial state
    handler({ type: 'DISPATCH', payload: { type: 'JUMP_TO_ACTION', index: 0, actionId: 0 } });
    expect(store.getState().count).toBe(0);
    expect(send).not.toHaveBeenCalled();

    store.destroy();
    expect(unsubscribe).toHaveBeenCalled();
    delete (window as unknown as { __REDUX_DEVTOOLS_EXTENSION__?: unknown })
      .__REDUX_DEVTOOLS_EXTENSION__;
  });
});

describe('computed', () => {
  it('combineComputed never observes a stale input (no diamond glitch)', () => {
    const store = createStore({ x: 1 });
    const a = computed(store, (s) => s.x);
    const b = computed(store, (s) => s.x * 2);
    const c = combineComputed([a, b], ([av, bv]) => bv - 2 * av);
    const seen: number[] = [];
    c.subscribe((v) => seen.push(v));

    store.setState({ x: 2 });

    expect(seen).toEqual([]);
    expect(c()).toBe(0);
  });

  it('a computed read inside a store listener is already up to date', () => {
    const store = createStore({ x: 1 });
    const listenerFirst = vi.fn();
    store.subscribe(() => listenerFirst(double()));
    const double = computed(store, (s) => s.x * 2);
    const changes = vi.fn();
    double.subscribe(changes);

    store.setState({ x: 5 });

    expect(listenerFirst).toHaveBeenCalledWith(10);
    expect(changes).toHaveBeenCalledWith(10, 2);
  });
});

describe('selector plugin', () => {
  it('returns a new snapshot per state change and keeps state keys enumerable', () => {
    const store = createStore({ a: 1, dbl: 0 }).use(
      selector({ selectors: { dbl: (s) => s.a * 2 } })
    );
    const first = store.getState();
    expect(store.getState()).toBe(first);
    store.setState({ a: 2 });
    const second = store.getState();
    expect(second).not.toBe(first);
    expect(Object.keys(second)).toEqual(['a', 'dbl']);
    expect(second.dbl).toBe(4);
    expect({ ...second }).toEqual({ a: 2, dbl: 4 });
  });

  it('useStore re-renders on full-state subscriptions', () => {
    const store = createStore({ a: 1, dbl: 0 }).use(
      selector({ selectors: { dbl: (s) => s.a * 2 } })
    );
    const { result } = renderHook(() => useStore(store));
    act(() => store.setState({ a: 3 }));
    expect(result.current.dbl).toBe(6);
  });
});

describe('federation', () => {
  it('supports subscribeStore as documented in the README', () => {
    const user = createStore({ name: 'a' });
    const cart = createStore({ items: [] as string[] });
    const federation = createFederation({ user, cart });
    const listener = vi.fn();
    const unsubscribe = federation.subscribeStore('user', listener);
    user.setState({ name: 'b' });
    cart.setState({ items: ['x'] });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]![0]).toEqual({ name: 'b' });
    unsubscribe();
    user.setState({ name: 'c' });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('React bindings', () => {
  it('useStore with a selector returning a new object does not loop forever', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = createStore({ a: 1, b: 2, c: 0 });
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      return useStore(store, (s) => ({ a: s.a, b: s.b }));
    });
    expect(result.current).toEqual({ a: 1, b: 2 });
    const before = renders;
    act(() => store.setState({ c: 1 }));
    expect(renders).toBe(before);
    act(() => store.setState({ a: 5 }));
    expect(result.current).toEqual({ a: 5, b: 2 });
  });

  it('useStore honours a custom equality function', () => {
    const store = createStore({ user: { id: 1, seen: 0 } });
    let renders = 0;
    renderHook(() => {
      renders++;
      return useStore(
        store,
        (s) => s.user,
        (x, y) => x.id === y.id
      );
    });
    const before = renders;
    act(() => store.setState({ user: { id: 1, seen: 1 } }));
    expect(renders).toBe(before);
  });

  it('useCreateStore works under StrictMode', () => {
    function Counter() {
      const store = useCreateStore({ count: 0 });
      const count = useStore(store, (s) => s.count);
      return React.createElement(
        'button',
        { onClick: () => store.setState({ count: count + 1 }) },
        String(count)
      );
    }
    const { getByRole, unmount } = render(
      React.createElement(StrictMode, null, React.createElement(Counter))
    );
    const button = getByRole('button');
    act(() => button.click());
    expect(button.textContent).toBe('1');
    unmount();
  });

  it('useCreateStore destroys the store after unmount', async () => {
    let captured: { getState(): unknown } | undefined;
    const { unmount } = renderHook(() => {
      const store = useCreateStore({ n: 1 });
      captured = store;
      return store;
    });
    unmount();
    await Promise.resolve();
    expect(() => captured!.getState()).toThrow('destroyed');
  });
});

describe('resetSlices', () => {
  it('resets only the named slices', async () => {
    const { combineSlices, createSlice, resetSlices } = await import('../../src/index.js');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const counter = createSlice('counter', (set) => ({
      count: 0,
      increment: () => set((s: { count: number }) => ({ count: s.count + 1 })),
    }));
    const user = createSlice('user', (set) => ({
      name: 'Guest',
      setName: (name: string) => set({ name }),
    }));
    const store = combineSlices(counter, user);
    store.increment();
    store.setName('John');

    resetSlices(store, 'user');

    expect(store.getState().name).toBe('Guest');
    expect(store.getState().count).toBe(1);
  });
});

describe('history inside batch', () => {
  it('undo inside batch() is not recorded as a new change', async () => {
    const { history } = await import('../../src/index.js');
    const store = createStore({ n: 0 }).use(history()) as ReturnType<
      typeof createStore<{ n: number }>
    > & {
      undo(): void;
      canRedo(): boolean;
    };
    store.setState({ n: 1 });
    store.setState({ n: 2 });
    batch(() => store.undo());
    expect(store.getState().n).toBe(1);
    expect(store.canRedo()).toBe(true);
  });
});
