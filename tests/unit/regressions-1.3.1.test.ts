/**
 * Regression tests for defects fixed in 1.3.1.
 * Every test here failed against 1.3.0.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createStore,
  createSlice,
  combineSlices,
  extendStore,
  sync,
  persist,
  createMockStorage,
  StoreError,
  StoreErrorCode,
} from '../../src/index.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => {
  vi.restoreAllMocks();
  vi.doUnmock('react');
  vi.resetModules();
});

describe('@oxog/state/vanilla entry', () => {
  it('loads without react and exports the store API without hooks', async () => {
    vi.resetModules();
    vi.doMock('react', () => {
      throw new Error('react was imported');
    });
    const vanilla = await import('../../src/vanilla.js');
    expect(typeof vanilla.createStore).toBe('function');
    expect(typeof vanilla.persist).toBe('function');
    expect('useStore' in vanilla).toBe(false);
    const store = vanilla.createStore({ n: 0 }, { inc: (s: { n: number }) => ({ n: s.n + 1 }) });
    store.getState().inc();
    expect(store.getState().n).toBe(1);
  });

  it('the main entry re-exports the same functions', async () => {
    const vanilla = await import('../../src/vanilla.js');
    const main = await import('../../src/index.js');
    expect(main.createStore).toBe(vanilla.createStore);
    expect(main.StoreError).toBe(vanilla.StoreError);
    expect(typeof main.useStore).toBe('function');
  });
});

describe('slice actions on the state', () => {
  it('combineSlices puts slice actions on getState(), also after reset()', () => {
    const store = combineSlices(
      createSlice('counter', (set) => ({
        count: 0,
        increment: () => set((s: { count: number }) => ({ count: s.count + 1 })),
      }))
    );
    store.getState().increment();
    expect(store.getState().count).toBe(1);
    store.reset();
    expect(store.getState().count).toBe(0);
    expect(typeof store.getState().increment).toBe('function');
    // still available on the store as before
    store.increment();
    expect(store.getState().count).toBe(1);
  });

  it('extendStore puts slice actions on getState()', () => {
    const base = createStore({ n: 0 });
    const store = extendStore(
      base,
      createSlice('todos', (set, get) => ({
        todos: [] as string[],
        addTodo: (todo: string) => set({ todos: [...(get() as { todos: string[] }).todos, todo] }),
      }))
    );
    store.getState().addTodo('x');
    expect(store.getState().todos).toEqual(['x']);
    expect(store.getState().n).toBe(0);
  });

  it('extendStore on a store without exposeAction sets the action through setState', () => {
    let state: Record<string, unknown> = { n: 0 };
    const custom = {
      getState: () => state,
      setState: (partial: Record<string, unknown>) => {
        state = { ...state, ...partial };
      },
    };
    const store = extendStore(
      custom as never,
      createSlice('counter', (set, get) => ({
        inc: () => set({ n: (get() as { n: number }).n + 1 }),
      }))
    );
    (store.getState() as unknown as { inc: () => void }).inc();
    expect(state.n).toBe(1);
  });
});

describe('sync: a newly opened tab', () => {
  it('takes the state of the open tabs instead of overwriting them', async () => {
    const channel = `sync-open-${Math.random()}`;
    const a = createStore({ todos: [] as string[] }).use(sync({ channel }));
    await sleep(20);
    a.setState({ todos: ['buy milk'] });
    await sleep(20);

    const b = createStore({ todos: [] as string[] }).use(sync({ channel }));
    await sleep(60);
    expect(a.getState().todos).toEqual(['buy milk']);
    expect(b.getState().todos).toEqual(['buy milk']);

    // changes still flow both ways
    b.setState({ todos: ['buy milk', 'from b'] });
    await sleep(40);
    expect(a.getState().todos).toEqual(['buy milk', 'from b']);
    a.destroy();
    b.destroy();
  });

  it('keeps a local change made before the reply arrives', async () => {
    const channel = `sync-race-${Math.random()}`;
    const a = createStore({ n: 1 }).use(sync({ channel }));
    await sleep(20);
    const b = createStore({ n: 0 }).use(sync({ channel }));
    b.setState({ n: 2 }); // before a's reply is delivered
    await sleep(60);
    expect(b.getState().n).toBe(2);
    expect(a.getState().n).toBe(2);
    a.destroy();
    b.destroy();
  });

  it('a single tab does not post its initial state', async () => {
    const channel = `sync-single-${Math.random()}`;
    const received: unknown[] = [];
    const listener = new BroadcastChannel(channel);
    listener.onmessage = (event) => received.push(event.data);
    const store = createStore({ n: 0 }).use(sync({ channel }));
    await sleep(40);
    expect(received).toEqual([{ __oxogStateSync: 'request' }]);
    store.destroy();
    listener.close();
  });
});

describe('StoreError', () => {
  const codeOf = (fn: () => unknown): unknown => {
    try {
      fn();
    } catch (error) {
      expect(error).toBeInstanceOf(StoreError);
      expect(error).toBeInstanceOf(Error);
      return (error as StoreError).code;
    }
    throw new Error('did not throw');
  };

  it('is thrown with a code for store and plugin errors', () => {
    const destroyed = createStore({ n: 0 });
    destroyed.destroy();
    expect(codeOf(() => destroyed.getState())).toBe(StoreErrorCode.STORE_DESTROYED);
    expect(codeOf(() => destroyed.setState({ n: 1 }))).toBe(StoreErrorCode.STORE_DESTROYED);

    const plugin = { name: 'p', version: '1', install() {} };
    expect(codeOf(() => createStore({}).use(plugin).use(plugin))).toBe(
      StoreErrorCode.PLUGIN_EXISTS
    );
    expect(
      codeOf(() =>
        createStore({}).use({ name: 'q', version: '1', dependencies: ['p'], install() {} })
      )
    ).toBe(StoreErrorCode.PLUGIN_DEPENDENCY_MISSING);
    expect(codeOf(() => createStore({}).use({} as never))).toBe(StoreErrorCode.INVALID_PLUGIN);

    const boom = new Error('boom');
    try {
      createStore({}).use({
        name: 'r',
        version: '1',
        install() {
          throw boom;
        },
      });
      throw new Error('did not throw');
    } catch (error) {
      expect(error).toBeInstanceOf(StoreError);
      expect((error as StoreError).code).toBe(StoreErrorCode.PLUGIN_INSTALL_FAILED);
      expect((error as Error).message).toBe("Failed to install plugin 'r': Error: boom");
      expect((error as Error).cause).toBe(boom);
    }
  });
});

describe('persist writeDebounce', () => {
  it('writes a pending change when the store is destroyed', () => {
    vi.useFakeTimers();
    try {
      const storage = createMockStorage();
      const setItem = vi.spyOn(storage, 'setItem');
      const store = createStore({ draft: '' }).use(
        persist({ key: 'draft', storage, writeDebounce: 300 })
      );
      store.setState({ draft: 'a' });
      store.setState({ draft: 'unsaved' });
      expect(storage.getItem('draft')).toBeNull();
      store.destroy();
      expect(JSON.parse(storage.getItem('draft')!).state.draft).toBe('unsaved');
      vi.advanceTimersByTime(500);
      expect(setItem).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
