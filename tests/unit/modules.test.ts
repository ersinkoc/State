/**
 * Tests for modules that were excluded from coverage in 1.2.0:
 * federation, validate, logger, middleware compatibility, slices, computed.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createStore,
  createFederation,
  createFederatedSelector,
  createFederatedComputed,
  waitForFederated,
  validate,
  createValidator,
  combineValidators,
  createFieldValidator,
  createAsyncValidator,
  logger,
  createLogger,
  toMiddlewareApi,
  middlewareCompat,
  createWithMiddleware,
  createSimpleMiddleware,
  compose,
  createSlice,
  combineSlices,
  createNamespacedSlice,
  extendStore,
  resetSlices,
  computed,
  combineComputed,
  memoizeSelector,
  produce,
  subscribeWithOptions,
  subscribeToMany,
  type ValidationAPI,
} from '../../src/index.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('federation', () => {
  const setup = () => {
    const user = createStore({ name: 'John' });
    const cart = createStore({ items: [] as string[] });
    const federation = createFederation({ user, cart }, { name: 'shop', debug: true });
    return { user, cart, federation };
  };

  it('combines state and notifies with the changed store', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const { user, federation } = setup();
    const listener = vi.fn();
    federation.subscribe(listener);

    user.setState({ name: 'Jane' });

    expect(federation.getState().user.name).toBe('Jane');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]![0].user.name).toBe('Jane');
    expect(listener.mock.calls[0]![1].user.name).toBe('John');
    expect(listener.mock.calls[0]![2]).toBe('user');
    expect(federation.getStore('user')).toBe(user);
    expect(federation.stores.user).toBe(user);
  });

  it('keeps notifying other listeners when one throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { user, federation } = setup();
    const ok = vi.fn();
    federation.subscribe(() => {
      throw new Error('boom');
    });
    federation.subscribe(ok);
    user.setState({ name: 'X' });
    expect(ok).toHaveBeenCalledTimes(1);
  });

  it('transaction notifies once and rolls back on error', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { user, cart, federation } = setup();
    const listener = vi.fn();
    federation.subscribe(listener);
    federation.subscribe(() => {
      throw new Error('listener');
    });

    federation.transaction((stores) => {
      stores.user.setState({ name: 'A' });
      stores.cart.setState({ items: ['x'] });
      // nested transactions run inline
      federation.transaction((s) => s.user.setState({ name: 'B' }));
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]![2]).toBe('user');

    expect(() =>
      federation.transaction((stores) => {
        stores.user.setState({ name: 'C' });
        throw new Error('fail');
      })
    ).toThrow('fail');
    expect(user.getState().name).toBe('B');
    expect(cart.getState().items).toEqual(['x']);

    expect(() => federation.transaction((async () => {}) as never)).toThrow('transactionAsync');

    // no changes: no notification
    listener.mockClear();
    federation.transaction(() => {});
    expect(listener).not.toHaveBeenCalled();
  });

  it('transactionAsync notifies once and rolls back on error', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { user, federation } = setup();
    const listener = vi.fn();
    federation.subscribe(listener);
    federation.subscribe(() => {
      throw new Error('listener');
    });

    await federation.transactionAsync(async (stores) => {
      stores.user.setState({ name: 'A' });
      await federation.transactionAsync(async (s) => s.cart.setState({ items: ['y'] }));
      await sleep(1);
      stores.user.setState({ name: 'B' });
    });
    expect(listener).toHaveBeenCalledTimes(1);

    await expect(
      federation.transactionAsync(async (stores) => {
        stores.user.setState({ name: 'C' });
        throw new Error('async fail');
      })
    ).rejects.toThrow('async fail');
    expect(user.getState().name).toBe('B');

    listener.mockClear();
    await federation.transactionAsync(async () => {});
    expect(listener).not.toHaveBeenCalled();
  });

  it('subscribeStore rejects unknown stores and destroy unsubscribes', () => {
    const { user, federation } = setup();
    expect(() => federation.subscribeStore('nope' as 'user', () => {})).toThrow('Unknown store');
    const listener = vi.fn();
    const storeListener = vi.fn();
    federation.subscribe(listener);
    federation.subscribeStore('user', storeListener);
    federation.destroy();
    user.setState({ name: 'Z' });
    expect(listener).not.toHaveBeenCalled();
    expect(storeListener).not.toHaveBeenCalled();
  });

  it('federated selectors and computed values', () => {
    const { user, cart, federation } = setup();
    const summary = createFederatedSelector(
      federation,
      (s) => `${s.user.name}:${s.cart.items.length}`
    );
    expect(summary()).toBe('John:0');

    const count = createFederatedComputed(federation, (s) => s.cart.items.length);
    const listener = vi.fn();
    const unsubscribe = count.subscribe(listener);
    user.setState({ name: 'Q' });
    expect(listener).not.toHaveBeenCalled();
    cart.setState({ items: ['a'] });
    expect(count.get()).toBe(1);
    expect(listener).toHaveBeenCalledWith(1, 0);
    unsubscribe();
    cart.setState({ items: ['a', 'b'] });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('waitForFederated resolves immediately, on change, or times out', async () => {
    const { cart, federation } = setup();
    await expect(
      waitForFederated(federation, (s) => s.user.name === 'John')
    ).resolves.toBeDefined();

    const pending = waitForFederated(federation, (s) => s.cart.items.length > 0, 1000);
    cart.setState({ items: ['a'] });
    await expect(pending).resolves.toMatchObject({ cart: { items: ['a'] } });

    await expect(waitForFederated(federation, () => false, 10)).rejects.toThrow('timed out');
  });
});

describe('validate plugin', () => {
  type Form = { email: string; age: number };

  it('validates on change with a custom validator and exposes the API', () => {
    const onError = vi.fn();
    const store = createStore<Form>({ email: 'a@b.c', age: 1 }).use(
      validate({
        schema: (s) => s.age >= 0,
        onError,
      })
    );
    const api = store as unknown as ValidationAPI;
    expect(api.isValid()).toBe(true);

    store.setState({ age: -1 });
    expect(api.isValid()).toBe(false);
    expect(api.getErrors()).toEqual([{ path: [], message: 'Validation failed' }]);
    expect(onError).toHaveBeenCalledTimes(1);

    api.clearErrors();
    expect(api.isValid()).toBe(true);
    expect(api.validate().valid).toBe(false);
  });

  it('supports ValidationResult, error arrays, and unknown results', () => {
    const store = createStore<Form>({ email: '', age: 0 });
    store.use(
      validate({
        name: 'v1',
        schema: () => [{ path: ['email'], message: 'required' }],
        on: 'manual',
      })
    );
    const api = store as unknown as ValidationAPI;
    expect(api.validate()).toEqual({
      valid: false,
      errors: [{ path: ['email'], message: 'required' }],
    });

    const other = createStore<Form>({ email: '', age: 0 }).use(
      validate({ schema: (() => ({ unexpected: true })) as never, on: 'manual' })
    );
    expect((other as unknown as ValidationAPI).validate().valid).toBe(true);
  });

  it('throwOnError throws from validate()', () => {
    const store = createStore<Form>({ email: '', age: 0 }).use(
      validate({
        schema: createFieldValidator<Form, 'email'>(
          'email',
          (v) => v.includes('@'),
          'invalid email'
        ),
        on: 'manual',
        throwOnError: true,
      })
    );
    expect(() => (store as unknown as ValidationAPI).validate()).toThrow(
      'Validation failed: email: invalid email'
    );
  });

  it('adapts Zod-like schemas and validates selected paths only', () => {
    const safeParse = vi.fn((data: unknown) => {
      const d = data as Partial<Form>;
      return typeof d.age === 'number' && d.age >= 0
        ? { success: true, data }
        : {
            success: false,
            error: { issues: [{ path: ['age'], message: 'too small', code: 'too_small' }] },
          };
    });
    const store = createStore<Form>({ email: 'x', age: 1 }).use(
      validate({ schema: { safeParse }, paths: ['age'] })
    );
    store.setState({ age: -5 });
    expect(safeParse).toHaveBeenLastCalledWith({ age: -5 });
    expect((store as unknown as ValidationAPI).getErrors()).toEqual([
      { path: ['age'], message: 'too small', rule: 'too_small' },
    ]);

    const noIssues = createStore<Form>({ email: '', age: 0 }).use(
      validate({ schema: { safeParse: () => ({ success: false }) }, on: 'manual' })
    );
    expect((noIssues as unknown as ValidationAPI).validate()).toEqual({ valid: false, errors: [] });
  });

  it('adapts Yup-like schemas', () => {
    const inner = {
      inner: [{ path: 'a.b', message: 'bad', type: 'min', value: 1 }, { message: 'root' }],
    };
    const yupMany = {
      validateSync: () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- mimics Yup, which throws plain ValidationError-shaped objects
        throw inner;
      },
      validate: async () => ({}),
    };
    const store = createStore<Form>({ email: '', age: 0 }).use(
      validate({ schema: yupMany, on: 'manual' })
    );
    expect((store as unknown as ValidationAPI).validate().errors).toEqual([
      { path: ['a', 'b'], message: 'bad', rule: 'min', value: 1 },
      { path: [], message: 'root', rule: undefined, value: undefined },
    ]);

    const yupOne = {
      validateSync: () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- mimics Yup, which throws plain ValidationError-shaped objects
        throw { path: 'email', message: 'email required', type: 'required' };
      },
      validate: async () => ({}),
    };
    const store2 = createStore<Form>({ email: '', age: 0 }).use(
      validate({ schema: yupOne, on: 'manual' })
    );
    expect((store2 as unknown as ValidationAPI).validate().errors).toEqual([
      { path: ['email'], message: 'email required', rule: 'required' },
    ]);

    const yupBare = {
      validateSync: () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- mimics Yup, which throws plain ValidationError-shaped objects
        throw {};
      },
      validate: async () => ({}),
    };
    const store3 = createStore<Form>({ email: '', age: 0 }).use(
      validate({ schema: yupBare, on: 'manual' })
    );
    expect((store3 as unknown as ValidationAPI).validate().errors).toEqual([
      { path: [], message: 'Validation failed', rule: undefined },
    ]);

    const valid = { validateSync: () => ({}), validate: async () => ({}) };
    const store4 = createStore<Form>({ email: '', age: 0 }).use(
      validate({ schema: valid, on: 'manual' })
    );
    expect((store4 as unknown as ValidationAPI).validate().valid).toBe(true);
  });

  it('treats unknown schema objects as valid', () => {
    const store = createStore<Form>({ email: '', age: 0 }).use(
      validate({ schema: {} as never, on: 'manual' })
    );
    expect((store as unknown as ValidationAPI).validate().valid).toBe(true);
  });

  it('validator helpers', async () => {
    const positive = createValidator<Form>((s) => s.age > 0, 'age must be positive');
    expect(positive({ email: '', age: 0 })).toEqual({
      valid: false,
      errors: [{ path: [], message: 'age must be positive' }],
    });
    expect(positive({ email: '', age: 1 }).valid).toBe(true);

    const combined = combineValidators<Form>(
      positive,
      (s) => s.email.length > 0,
      () => [{ path: ['x'], message: 'array' }],
      () => true
    );
    expect(combined({ email: '', age: 0 }).errors).toEqual([
      { path: [], message: 'age must be positive' },
      { path: [], message: 'Validation failed' },
      { path: ['x'], message: 'array' },
    ]);

    const field = createFieldValidator<Form, 'age'>('age', (v) => v < 150, 'too old');
    expect(field({ email: '', age: 200 }).errors).toEqual([
      { path: ['age'], message: 'too old', value: 200 },
    ]);
    expect(field({ email: '', age: 2 }).valid).toBe(true);

    const asyncValidator = createAsyncValidator<Form>(async (s) =>
      s.email ? [] : [{ path: ['email'], message: 'taken' }]
    );
    await expect(asyncValidator({ email: '', age: 0 })).resolves.toEqual({
      valid: false,
      errors: [{ path: ['email'], message: 'taken' }],
    });
    await expect(asyncValidator({ email: 'a', age: 0 })).resolves.toEqual({
      valid: true,
      errors: [],
    });
  });
});

describe('logger plugin', () => {
  const fakeConsole = () =>
    ({
      log: vi.fn(),
      group: vi.fn(),
      groupCollapsed: vi.fn(),
      groupEnd: vi.fn(),
    }) as unknown as Console &
      Record<'log' | 'group' | 'groupCollapsed' | 'groupEnd', ReturnType<typeof vi.fn>>;

  it('logs plain output with diff and respects filter/level/enabled', () => {
    const out = fakeConsole();
    const store = createStore({ count: 0, name: 'a' }).use(
      logger({
        logger: out,
        colors: false,
        timestamp: false,
        collapsed: false,
        name: 'Counter',
        actionName: (s, p) => (s.count > p.count ? 'INC' : 'OTHER'),
        filter: (s) => s.count !== 99,
        stateTransformer: (s) => ({ ...s, name: '***' }),
      })
    );
    store.setState({ count: 1 });
    expect(out.group).toHaveBeenCalledWith('Counter INC');
    expect(out.log).toHaveBeenCalledWith('prev state:', { count: 0, name: '***' });
    expect(out.log).toHaveBeenCalledWith('  count:', 0, '→', 1);
    expect(out.groupEnd).toHaveBeenCalled();

    out.group.mockClear();
    store.setState({ count: 99 });
    expect(out.group).not.toHaveBeenCalled();

    const quiet = fakeConsole();
    createStore({ a: 0 })
      .use(logger({ logger: quiet, level: 'warn' }))
      .setState({ a: 1 });
    createStore({ a: 0 })
      .use(logger({ logger: quiet, enabled: false }))
      .setState({ a: 1 });
    expect(quiet.log).not.toHaveBeenCalled();
  });

  it('falls back to plain log lines without console groups', () => {
    const log = vi.fn();
    const store = createStore({ a: 0 }).use(
      logger({ logger: { log } as unknown as Console, colors: false, diff: false })
    );
    store.setState({ a: 1 });
    expect(log.mock.calls[0]![0]).toMatch(/^=== Store STATE_CHANGE @ \d\d:\d\d:\d\d\.\d{3} ===$/);
    expect(log).toHaveBeenLastCalledWith('===');
  });

  it('uses styled output in browsers', () => {
    const out = fakeConsole();
    const store = createStore({ a: 0 }).use(logger({ logger: out, timestamp: false }));
    store.setState({ a: 1 });
    expect(out.groupCollapsed).toHaveBeenCalledWith('%cStore STATE_CHANGE', expect.any(String));
    expect(out.log).toHaveBeenCalledWith('  %ca:', expect.any(String), 0, '→', 1);
  });

  it('createLogger merges default options', () => {
    const out = fakeConsole();
    const make = createLogger({ logger: out, colors: false, timestamp: false });
    createStore({ a: 0 })
      .use(make({ name: 'X' }))
      .setState({ a: 2 });
    expect(out.groupCollapsed).toHaveBeenCalledWith('X STATE_CHANGE');
  });
});

describe('middleware compatibility', () => {
  it('toMiddlewareApi maps set/get/subscribe/destroy', () => {
    const store = createStore({ a: { x: 1, y: 2 }, b: 0 });
    const api = toMiddlewareApi(store);
    api.setState({ a: { x: 5 } } as never);
    expect(store.getState().a).toEqual({ x: 5, y: 2 });
    api.setState((s) => ({ b: s.b + 1 }));
    api.setState((s) => ({ b: s.b + 1 }), true);
    api.setState({ b: 10 }, true);
    expect(api.getState().b).toBe(10);
    const listener = vi.fn();
    const unsubscribe = api.subscribe(listener);
    api.setState({ b: 11 });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    api.destroy?.();
    expect(() => store.getState()).toThrow('destroyed');
  });

  it('middlewareCompat applies state returned by a middleware', () => {
    const withDefaults = createSimpleMiddleware<{ a: number; extra?: string }>(
      'defaults',
      (creator) => (set, get, api) => ({
        ...creator(set, get, api),
        extra: 'added',
        helper: () => {},
      })
    );
    expect(withDefaults.name).toBe('defaults');
    const store = createStore<{ a: number; extra?: string }>({ a: 1 }).use(
      middlewareCompat(withDefaults)
    );
    expect(store.getState().extra).toBe('added');

    const unchanged = createStore({ a: 1 }).use(middlewareCompat((creator) => creator));
    expect(unchanged.getState()).toEqual({ a: 1 });
    const nothing = createStore({ a: 1 }).use(middlewareCompat(() => (() => undefined) as never));
    expect(nothing.getState()).toEqual({ a: 1 });
  });

  it('createWithMiddleware builds a store from a state creator', () => {
    const api = createWithMiddleware<{ count: number; inc: () => void }>((set, get) => ({
      count: 0,
      inc: () => set((s) => ({ count: s.count + 1 })),
    }));
    api.getState().inc();
    expect(api.getState().count).toBe(1);
    api.setState({ count: 5 });
    api.setState((s) => ({ count: s.count * 2 }), true);
    api.setState({ count: 3 }, true);
    expect(api.getState().count).toBe(3);
    const listener = vi.fn();
    api.subscribe(listener);
    api.setState((s) => ({ count: s.count + 1 }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(api.use({ name: 'noop', version: '1.0.0', install: () => {} })).toBe(api);
    api.destroy?.();
  });

  it('createWithMiddleware reports use before initialization', () => {
    expect(() =>
      createWithMiddleware<{ a: number }>((set) => {
        set({ a: 1 });
        return { a: 0 };
      })
    ).toThrow('Store not initialized');
    expect(() => createWithMiddleware<{ a: number }>((_set, get) => get())).toThrow(
      'Store not initialized'
    );
  });

  it('compose applies middlewares right to left', () => {
    const order: string[] = [];
    const mw = (label: string) => (creator: any) => (set: any, get: any, api: any) => {
      order.push(label);
      return creator(set, get, api);
    };
    const composed = compose<{ a: number }>(mw('outer'), mw('inner'));
    composed(() => ({ a: 1 }))(
      () => {},
      () => ({ a: 1 }),
      {} as never
    );
    expect(order).toEqual(['outer', 'inner']);
  });
});

describe('slices', () => {
  it('namespaced slices, placeholder set/get, and extendStore', () => {
    const settings = createNamespacedSlice('settings', (set, get) => ({
      theme: 'dark',
      setTheme: (theme: string) => set({ theme }),
      toggle: () => set({ theme: get().theme === 'dark' ? 'light' : 'dark' }),
    }));
    let placeholderGet: unknown;
    const counter = createSlice('counter', (set, get) => {
      placeholderGet = get();
      return { count: 0, inc: () => set((s: { count: number }) => ({ count: s.count + 1 })) };
    });
    const store = combineSlices(settings, counter);
    expect(placeholderGet).toBeTypeOf('object');
    expect(store.getState()).toMatchObject({ settings: { theme: 'dark' }, count: 0 });
    (store as any).setTheme('light');
    (store as any).toggle();
    expect(store.getState().settings).toEqual({ theme: 'dark' });
    (store as any).inc();
    resetSlices(store, 'settings', 'missing');

    const base = createStore({ base: true });
    const extended = extendStore(
      base,
      createSlice('extra', (set) => ({
        tags: [] as string[],
        addTag: (tag: string) => set((s: { tags: string[] }) => ({ tags: [...s.tags, tag] })),
        clear: () => set({ tags: [] }),
      }))
    );
    (extended as any).addTag('a');
    expect(extended.getState().tags).toEqual(['a']);
    resetSlices(extended, 'extra');
    expect(extended.getState().tags).toEqual([]);
    (extended as any).addTag('b');
    (extended as any).clear();
    expect(extended.getState().tags).toEqual([]);
  });

  it('resetSlices falls back to reset() for plain stores', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createStore({ a: 1 });
    store.setState({ a: 2 });
    resetSlices(store, 'anything');
    expect(store.getState().a).toBe(1);
    expect(warn).toHaveBeenCalled();
  });
});

describe('computed extras', () => {
  it('lazy computed, invalidate, history and destroy', () => {
    const store = createStore({ x: 1, y: 1 });
    const selector = vi.fn((s: { x: number }) => s.x * 10);
    const c = computed(store, selector, { lazy: true, cacheSize: 2 });
    expect(selector).not.toHaveBeenCalled();
    expect(c.get()).toBe(10);
    store.setState({ x: 2 });
    expect(c()).toBe(20);
    expect(c.getHistory()).toEqual([20, 10]);

    const listener = vi.fn();
    c.subscribe(listener);
    c.invalidate();
    expect(listener).not.toHaveBeenCalled();
    c.subscribe(() => {
      throw new Error('listener');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    store.setState({ x: 3 });
    expect(listener).toHaveBeenCalledWith(30, 20);

    c.destroy();
    c.destroy();
    c.invalidate();
    expect(() => c()).toThrow('destroyed');
    expect(() => c.subscribe(() => {})).toThrow('destroyed');

    const lazy = computed(store, (s) => s.y, { lazy: true });
    lazy.subscribe(() => {});
    expect(lazy()).toBe(1);
    lazy.invalidate();
  });

  it('invalidate re-runs the selector and notifies on a new value', () => {
    const store = createStore({ x: 1 });
    let factor = 1;
    const c = computed(store, (s) => s.x * factor);
    const listener = vi.fn();
    c.subscribe(listener);
    factor = 3;
    c.invalidate();
    expect(listener).toHaveBeenCalledWith(3, 1);
  });

  it('combineComputed notifies, caches, invalidates and destroys', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = createStore({ a: 1, b: 2 });
    const a = computed(store, (s) => s.a);
    const b = computed(store, (s) => s.b);
    const sum = combineComputed([a, b], ([av, bv]) => av + bv, { cacheSize: 2 });
    const listener = vi.fn();
    const unsubscribe = sum.subscribe(listener);
    sum.subscribe(() => {
      throw new Error('x');
    });
    store.setState({ a: 5 });
    expect(sum.get()).toBe(7);
    expect(listener).toHaveBeenCalledWith(7, 3);
    store.setState({ b: 3 });
    expect(sum.getHistory()).toEqual([8, 7]);
    unsubscribe();
    sum.invalidate();
    sum.destroy();
    sum.destroy();
    sum.invalidate();
    store.setState({ a: 9 });
    expect(() => sum()).toThrow('destroyed');
    expect(() => sum.subscribe(() => {})).toThrow('destroyed');
  });

  it('memoizeSelector keeps the previous result when equal', () => {
    const memo = memoizeSelector((s: { list: number[] }) => s.list.filter((n) => n > 1));
    const first = memo({ list: [1, 2, 3] });
    expect(memo({ list: [1, 2, 3] })).toBe(first);
    expect(memo({ list: [1, 2, 4] })).toEqual([2, 4]);
  });
});

describe('produce extras', () => {
  it('supports delete, has, keys, defineProperty, reassigned drafts and replacements', () => {
    const base = { a: { n: 1 }, b: { n: 2 }, list: [{ v: 1 }], gone: 1 } as Record<string, any>;
    const next = produce(base, (draft) => {
      expect('a' in draft).toBe(true);
      expect(Object.keys(draft)).toEqual(['a', 'b', 'list', 'gone']);
      expect(Object.getPrototypeOf(draft)).toBe(Object.prototype);
      delete draft.gone;
      delete draft.missing;
      draft.c = draft.a; // reassign a draft
      draft.a.n = 10;
      draft.list = draft.list.map((item: { v: number }) => item); // array of drafts
      draft.list[0].v = 5;
      draft.same = undefined;
      draft.b.n = 2; // same value: no copy
      Object.defineProperty(draft, 'defined', { value: 1, enumerable: true, writable: true });
      (draft as any).__proto__ = { polluted: true };
      expect(Reflect.setPrototypeOf(draft, null)).toBe(false);
    });
    expect(base.a.n).toBe(1);
    expect(base.gone).toBe(1);
    expect(next.gone).toBeUndefined();
    expect(next.a).toEqual({ n: 10 });
    expect(next.c).toEqual({ n: 10 });
    expect(next.b).toBe(base.b);
    expect(next.list[0].v).toBe(5);
    expect(base.list[0].v).toBe(1);
    expect(next.defined).toBe(1);
    expect(({} as any).polluted).toBeUndefined();

    expect(produce(base, () => ({ replaced: true }) as never)).toEqual({ replaced: true });
    expect(produce(base, () => {})).toBe(base);
    expect(produce(5, (n) => n + 1)).toBe(6);
    expect(produce(5, () => {})).toBe(5);

    const nullProto = Object.assign(Object.create(null), { a: 1 });
    const np = produce(nullProto, (draft: any) => {
      draft.a = 2;
    });
    expect(np.a).toBe(2);
    expect(Object.getPrototypeOf(np)).toBe(null);
  });
});

describe('enhanced subscriptions', () => {
  it('throttles, filters with when, and rejects debounce+throttle', async () => {
    const store = createStore({ n: 0, flag: false });
    expect(() =>
      subscribeWithOptions(
        store,
        (s) => s.n,
        () => {},
        { debounce: 1, throttle: 1 }
      )
    ).toThrow();

    const throttled = vi.fn();
    const unsubscribe = subscribeWithOptions(store, (s) => s.n, throttled, { throttle: 30 });
    store.setState({ n: 1 });
    store.setState({ n: 2 });
    store.setState({ n: 3 });
    expect(throttled).toHaveBeenCalledTimes(1);
    await sleep(50);
    expect(throttled).toHaveBeenLastCalledWith(3, 2);
    store.setState({ n: 4 });
    store.setState({ n: 5 });
    unsubscribe();
    await sleep(50);

    const debounced = vi.fn();
    const stop = subscribeWithOptions(store, (s) => s.n, debounced, { debounce: 20 });
    store.setState({ n: 6 });
    store.setState({ n: 7 });
    stop();
    await sleep(40);
    expect(debounced).not.toHaveBeenCalled();

    const many = vi.fn();
    subscribeToMany(store, { n: (s) => s.n, flag: (s) => s.flag }, many);
    store.setState({ flag: true });
    expect(many).toHaveBeenCalledWith({ n: 7, flag: true }, { n: 7, flag: false });
  });
});
