/**
 * README examples, verbatim. Every ```typescript / ```tsx block of README.md is
 * reproduced below between `README` markers (imports omitted: they are hoisted
 * to the top of this file and point at the package source) and run. Names the
 * examples take for granted (`store`, `analytics`, ...) are declared just
 * before each block. Hooks run inside `renderHook`, components are rendered.
 * `fetch` is stubbed and `z` is a minimal Zod stand-in (zod is not a
 * dependency). The drift guard at the bottom fails when the README changes
 * without this file, and checks that every name a README block imports is
 * exported by the entry it is imported from.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, renderHook, screen, fireEvent, act } from '@testing-library/react';
import {
  createStore,
  useStore,
  useShallow,
  useStoreSelector,
  useStoreActions,
  useSetState,
  useTransientSubscribe,
  useCreateStore,
  useAction,
  batch,
  createSlice,
  combineSlices,
  resetSlices,
  computed,
  createFederation,
  persist,
  devtools,
  history,
  hasHistory,
  sync,
  immer,
  produce,
  logger,
  effects,
  createEffect,
  validate,
  createTestStore,
  spyOnStore,
  mockAction,
  snapshot,
  type Store,
  type ValidationAPI,
} from '../../src/index.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function captureLogs(): unknown[][] {
  const logs: unknown[][] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args);
  });
  return logs;
}

/** `fetch` answering every request with `body` as JSON. */
function stubFetch(body: unknown) {
  const fetch = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(body)))
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

type Check = (value: unknown) => string | undefined;
interface Rule {
  check: Check;
  email(): Rule;
  min(n: number): Rule;
  max(n: number): Rule;
}
/** Just enough of Zod's `z` for the Validate example (same `safeParse` result shape). */
const z = (() => {
  const rule = (check: Check): Rule => ({
    check,
    email: () =>
      rule((v) => check(v) ?? (/^[^@\s]+@[^@\s]+$/.test(v as string) ? undefined : 'Invalid email')),
    min: (n) => rule((v) => check(v) ?? ((v as number) >= n ? undefined : `Too small: ${n}`)),
    max: (n) => rule((v) => check(v) ?? ((v as number) <= n ? undefined : `Too big: ${n}`)),
  });
  return {
    string: () => rule((v) => (typeof v === 'string' ? undefined : 'Expected string')),
    number: () => rule((v) => (typeof v === 'number' ? undefined : 'Expected number')),
    object: (shape: Record<string, Rule>) => ({
      safeParse(data: unknown) {
        const issues = Object.entries(shape).flatMap(([key, r]) => {
          const message = r.check((data as Record<string, unknown>)[key]);
          return message === undefined ? [] : [{ path: [key], message }];
        });
        return issues.length === 0
          ? { success: true, data }
          : { success: false, error: { issues } };
      },
    }),
  };
})();

describe('README examples', () => {
  it('Quick Start', () => {
    const logs = captureLogs();
    // README:begin
    // State plus actions. An action receives the current state (and any
    // arguments) and returns the part of the state to update.
    const store = createStore(
      { count: 0 },
      {
        increment: (state) => ({ count: state.count + 1 }),
        incrementBy: (state, by: number) => ({ count: state.count + by }),
      }
    );

    // Use in React
    function Counter() {
      const count = useStore(store, (s) => s.count);
      const increment = useStore(store, (s) => s.increment);

      return <button onClick={() => increment()}>{count}</button>;
    }

    // Use in vanilla JS
    store.subscribe((state) => console.log(state.count));
    store.getState().increment(); // actions live on the state...
    store.incrementBy(5); // ...and on the store
    // README:end
    expect(logs).toEqual([[1], [6]]);
    render(<Counter />);
    const button = screen.getByRole('button');
    expect(button.textContent).toBe('6');
    fireEvent.click(button);
    expect(button.textContent).toBe('7');
    expect(logs).toEqual([[1], [6], [7]]);
  });

  it('createStore(initialState, actions?)', () => {
    // README:begin
    // Separate actions (recommended in TypeScript: `state` is typed automatically)
    const counter = createStore(
      { count: 0 },
      { increment: (state) => ({ count: state.count + 1 }) }
    );

    // Inline actions, prefixed with $ (the $ is dropped from the name)
    const inline = createStore({
      count: 0,
      $increment: (state: { count: number }) => ({ count: state.count + 1 }),
    });
    inline.increment();

    // Fluent builder
    const fluent = createStore({ count: 0 })
      .action('increment', (state) => ({ count: state.count + 1 }));
    fluent.increment();
    // README:end
    counter.increment();
    counter.getState().increment();
    expect(counter.getState().count).toBe(2);
    expect(inline.getState().count).toBe(1);
    expect(inline.getState()).not.toHaveProperty('$increment');
    expect(fluent.getState().count).toBe(1);
  });

  it('batch(fn)', () => {
    const store = createStore({ count: 0, name: '' });
    const listener = vi.fn();
    store.subscribe(listener);
    // README:begin
    batch(() => {
      store.setState({ count: 1 });
      store.setState({ name: 'John' });
    }); // Single notification
    // README:end
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getState()).toEqual({ count: 1, name: 'John' });
  });

  it('useStore(store, selector?, equalityFn?)', () => {
    const store = createStore({ count: 0, user: { id: 1, name: 'Ada' } as { id: number; name: string } | null });
    const { result } = renderHook(() => {
      // README:begin
      // Full state
      const state = useStore(store);

      // With selector
      const count = useStore(store, (s) => s.count);

      // With custom equality: no re-render while the user id stays the same
      const user = useStore(store, (s) => s.user, (a, b) => a?.id === b?.id);
      // README:end
      return { state, count, user };
    });
    expect(result.current.count).toBe(0);
    expect(result.current.user).toEqual({ id: 1, name: 'Ada' });
    expect(result.current.state).toBe(store.getState());
    act(() => store.setState({ count: 1 }));
    expect(result.current.count).toBe(1);
    expect(result.current.state.count).toBe(1);
  });

  it('useStore: custom equality skips re-renders', () => {
    const store = createStore({ count: 0, user: { id: 1, name: 'Ada' } as { id: number; name: string } | null });
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      return useStore(store, (s) => s.user, (a, b) => a?.id === b?.id);
    });
    const before = renders;
    act(() => store.setState({ user: { id: 1, name: 'Ada Lovelace' } }));
    expect(renders).toBe(before);
    expect(result.current?.name).toBe('Ada');
    act(() => store.setState({ user: { id: 2, name: 'Grace' } }));
    expect(result.current?.name).toBe('Grace');
  });

  it('useShallow(selector)', () => {
    const store = createStore({ a: 1, b: 2, c: 3 });
    const { result } = renderHook(() => {
      // README:begin
      const data = useStore(store, useShallow((s) => ({ a: s.a, b: s.b })));
      // README:end
      return data;
    });
    const first = result.current;
    expect(first).toEqual({ a: 1, b: 2 });
    act(() => store.setState({ c: 4 }));
    expect(result.current).toBe(first);
  });

  it('useStoreSelector(store, selectors)', () => {
    const store = createStore({
      users: [{ name: 'Ada' }, { name: 'Grace' }],
      orders: [{ total: 10 }, { total: 32 }],
    });
    const { result } = renderHook(() => {
      // README:begin
      const { userCount, totalRevenue } = useStoreSelector(store, {
        userCount: (s) => s.users.length,
        totalRevenue: (s) => s.orders.reduce((sum, o) => sum + o.total, 0),
      });
      // README:end
      return { userCount, totalRevenue };
    });
    expect(result.current).toEqual({ userCount: 2, totalRevenue: 42 });
  });

  it('useStoreActions(store, ...actionNames)', () => {
    const store = createStore(
      { count: 0 },
      {
        increment: (s) => ({ count: s.count + 1 }),
        decrement: (s) => ({ count: s.count - 1 }),
      }
    );
    const { result, rerender } = renderHook(() => {
      // README:begin
      const { increment, decrement } = useStoreActions(store, 'increment', 'decrement');
      // README:end
      return { increment, decrement };
    });
    const first = result.current;
    act(() => {
      first.increment();
      first.increment();
      first.decrement();
    });
    expect(store.getState().count).toBe(1);
    rerender();
    expect(result.current.increment).toBe(first.increment);
    expect(result.current.decrement).toBe(first.decrement);
  });

  it('useSetState(store)', () => {
    const store = createStore({ name: '' });
    // README:begin
    function Form() {
      const setState = useSetState(store);

      return <input onChange={(e) => setState({ name: e.target.value })} />;
    }
    // README:end
    render(<Form />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ada' } });
    expect(store.getState().name).toBe('Ada');
  });

  it('useTransientSubscribe(store, selector, callback, equalityFn?)', () => {
    const store = createStore({ pageViews: 0 });
    const analytics = { track: vi.fn() };
    let renders = 0;
    // README:begin
    function Analytics() {
      useTransientSubscribe(
        store,
        (s) => s.pageViews,
        (views) => analytics.track('page_view', { count: views })
      );

      return <div>Tracking active</div>;
    }
    // README:end
    function Counted() {
      renders++;
      return <Analytics />;
    }
    render(<Counted />);
    expect(screen.getByText('Tracking active')).toBeTruthy();
    const before = renders;
    act(() => store.setState({ pageViews: 1 }));
    expect(analytics.track).toHaveBeenCalledWith('page_view', { count: 1 });
    expect(renders).toBe(before);
  });

  it('useCreateStore(initialState)', () => {
    const error = vi.spyOn(console, 'error');
    // README:begin
    function MyComponent() {
      const store = useCreateStore({ count: 0 });
      // The store is destroyed after the component unmounts (StrictMode safe)
    }
    // README:end
    const { unmount } = renderHook(() => MyComponent());
    unmount();
    expect(error).not.toHaveBeenCalled();
  });

  it('useCreateStore: the store lives as long as the component', async () => {
    const { result, unmount } = renderHook(() => useCreateStore({ count: 0 }));
    const store = result.current;
    store.setState({ count: 1 });
    expect(store.getState().count).toBe(1);
    unmount();
    await Promise.resolve();
    expect(() => store.setState({ count: 2 })).toThrow();
  });

  it('useAction(store, actionName)', () => {
    const store = createStore({ count: 0 }, { increment: (s) => ({ count: s.count + 1 }) });
    const { result, rerender } = renderHook(() => {
      // README:begin
      const increment = useAction(store, 'increment');
      // README:end
      return increment;
    });
    const first = result.current;
    act(() => {
      first();
    });
    expect(store.getState().count).toBe(1);
    rerender();
    expect(result.current).toBe(first);
  });

  it('Slices', () => {
    // README:begin
    const userSlice = createSlice('user', (set) => ({
      name: '',
      email: '',
      login: (name: string, email: string) => set({ name, email }),
      logout: () => set({ name: '', email: '' }),
    }));

    const cartSlice = createSlice('cart', (set, get) => ({
      items: [] as string[],
      addItem: (item: string) => set({ items: [...get().items, item] }),
    }));

    const store = combineSlices(userSlice, cartSlice);

    store.login('John', 'john@example.com');
    store.addItem('book');
    store.getState().name; // 'John'
    store.getState().logout(); // slice actions are on the state too

    resetSlices(store, 'cart'); // resets only the cart slice
    // README:end
    expect(store.getState().name).toBe('');
    expect(store.getState().items).toEqual([]);
    store.login('John', 'john@example.com');
    store.addItem('book');
    expect(store.getState().name).toBe('John');
    resetSlices(store, 'cart');
    expect(store.getState().items).toEqual([]);
    expect(store.getState().name).toBe('John');
  });

  it('Computed Values', () => {
    const logs = captureLogs();
    // README:begin
    const store = createStore({
      items: [{ price: 10, qty: 2 }, { price: 20, qty: 1 }],
    });

    const totalItems = computed(store, (state) =>
      state.items.reduce((sum, i) => sum + i.qty, 0)
    );
    const totalPrice = computed(store, (state) =>
      state.items.reduce((sum, i) => sum + i.price * i.qty, 0)
    );

    console.log(totalItems()); // 3
    console.log(totalPrice()); // 40
    totalPrice.subscribe((value, prev) => console.log(`total ${prev} -> ${value}`));
    // README:end
    store.setState({ items: [{ price: 5, qty: 1 }] });
    expect(logs).toEqual([[3], [40], ['total 40 -> 5']]);
  });

  it('Store Federation', () => {
    const logs = captureLogs();
    // README:begin
    const userStore = createStore({ name: 'John' });
    const cartStore = createStore({ items: [] as string[] });
    const settingsStore = createStore({ theme: 'dark' });

    const federation = createFederation({
      user: userStore,
      cart: cartStore,
      settings: settingsStore,
    });

    // Access all stores
    const state = federation.getState();
    console.log(state.user.name, state.cart.items, state.settings.theme);

    // Subscribe to one store
    federation.subscribeStore('user', (userState) => {
      console.log('User changed:', userState);
    });

    // Subscribe to all stores
    federation.subscribe((state, prevState, changedStore) => {
      console.log(`${String(changedStore)} changed`);
    });
    // README:end
    userStore.setState({ name: 'Jane' });
    cartStore.setState({ items: ['book'] });
    expect(logs).toEqual([
      ['John', [], 'dark'],
      ['user changed'],
      ['User changed:', { name: 'Jane' }],
      ['cart changed'],
    ]);
  });

  it('Store Federation: async transactions', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const userStore = createStore({ name: 'John' });
    const cartStore = createStore({ items: [] as string[] });
    const federation = createFederation({ user: userStore, cart: cartStore });
    // README:begin
    // Sequential: each transaction has its own snapshot and rollback
    await federation.transactionAsync(async ({ cart }) => {
      cart.setState({ items: ['book'] });
    });
    await federation.transactionAsync(async ({ user }) => {
      user.setState({ name: 'Jane' });
    });

    // Or queue transactions started from different places
    let queue = Promise.resolve();
    function runTransaction(fn: Parameters<typeof federation.transactionAsync>[0]) {
      const run = queue.then(() => federation.transactionAsync(fn));
      queue = run.catch(() => {});
      return run;
    }
    // README:end
    expect(cartStore.getState().items).toEqual(['book']);
    expect(userStore.getState().name).toBe('Jane');

    // Queued: the failing transaction rolls back only its own changes
    const failing = runTransaction(async ({ cart }) => {
      cart.setState({ items: [] });
      await Promise.resolve();
      throw new Error('failed');
    });
    const next = runTransaction(async ({ user }) => {
      user.setState({ name: 'Ann' });
    });
    await expect(failing).rejects.toThrow('failed');
    await next;
    expect(cartStore.getState().items).toEqual(['book']);
    expect(userStore.getState().name).toBe('Ann');
    expect(warn).not.toHaveBeenCalled();
  });

  it('Persist', async () => {
    const logs = captureLogs();
    localStorage.setItem('my-app', JSON.stringify({ state: { count: 5 }, version: 1 }));
    // README:begin
    const store = createStore({ count: 0, temp: '' })
      .use(persist({
        key: 'my-app',
        storage: localStorage,
        version: 1,
        migrate: (state, version) => state as { count: number; temp: string },
        partialize: (state) => ({ count: state.count }), // Only persist count
        writeDebounce: 100,
        onRehydrateStorage: (state) => console.log('Hydrated:', state),
        onPersistError: (error) => console.warn('Could not save state', error),
      }));
    // README:end
    expect(logs).toEqual([['Hydrated:', { count: 5 }]]);
    expect(store.getState().count).toBe(5);
    store.setState({ count: 6, temp: 'not saved' });
    await vi.waitFor(() =>
      expect(JSON.parse(localStorage.getItem('my-app')!)).toEqual({
        state: { count: 6 },
        version: 1,
      })
    );
    store.destroy();
  });

  it('DevTools', () => {
    // README:begin
    const store = createStore({ count: 0 })
      .use(devtools({ name: 'My Store' }));
    // README:end
    // Without the extension the plugin does nothing
    store.setState({ count: 1 });
    expect(store.getState().count).toBe(1);
  });

  it('History', () => {
    // README:begin
    const store = createStore({ count: 0 })
      .use(history({ limit: 50 }));

    store.setState({ count: 1 });
    store.setState({ count: 2 });
    if (hasHistory(store)) {
      store.undo(); // { count: 1 }
      store.redo(); // { count: 2 }
    }
    // README:end
    expect(hasHistory(store)).toBe(true);
    expect(store.getState().count).toBe(2);
    if (hasHistory(store)) {
      store.undo();
      expect(store.getState()).toEqual({ count: 1 });
      store.redo();
      expect(store.getState()).toEqual({ count: 2 });
    }
  });

  it('Sync', async () => {
    // README:begin
    const store = createStore({ count: 0 })
      .use(sync({ channel: 'my-app' }));
    // README:end
    const otherTab = createStore({ count: 0 }).use(sync({ channel: 'my-app' }));
    await new Promise((r) => setTimeout(r, 20));
    store.setState({ count: 3 });
    await vi.waitFor(() => expect(otherTab.getState().count).toBe(3));
    store.destroy();
    otherTab.destroy();
  });

  it('Immer-style updates', () => {
    // README:begin
    const store = createStore({ todos: [{ text: 'a', done: false }] }).use(immer());

    // With the plugin, setState also accepts a recipe that mutates a draft
    // (in TypeScript, cast setState or use produce directly).
    store.setState(produce(store.getState(), (draft) => {
      for (const todo of draft.todos) todo.done = true;
      draft.todos.push({ text: 'b', done: false });
    }));
    // README:end
    expect(store.getState().todos).toEqual([
      { text: 'a', done: true },
      { text: 'b', done: false },
    ]);
  });

  it('Logger', () => {
    const output: unknown[][] = [];
    for (const method of ['log', 'group', 'groupCollapsed', 'groupEnd', 'debug', 'info'] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        output.push(args);
      });
    }
    // README:begin
    const store = createStore({ count: 0 })
      .use(logger({
        level: 'debug',
        collapsed: true,
        diff: true,
        timestamp: true,
        filter: (state, prevState) => state.count > 0,
      }));
    // README:end
    store.setState({ count: 0 });
    expect(output).toEqual([]); // filtered out: count is not > 0
    store.setState({ count: 1 });
    expect(output.length).toBeGreaterThan(0);
  });

  it('Effects', async () => {
    const fetch = stubFetch(['apple', 'apricot']);
    // README:begin
    const store = createStore({
      searchTerm: '',
      results: [] as string[],
    })
    .use(effects({
      effects: [
        createEffect(
          'search',
          (state) => state.searchTerm,
          async (term, _prev, { setState, signal }) => {
            const res = await fetch(`/api/search?q=${term}`, { signal });
            const results = await res.json();
            setState({ results });
          },
          { debounce: 300 }
        ),
      ],
    }));
    // README:end
    fetch.mockClear();
    store.setState({ searchTerm: 'a' });
    store.setState({ searchTerm: 'ap' });
    await vi.waitFor(() => expect(store.getState().results).toEqual(['apple', 'apricot']));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]![0]).toBe('/api/search?q=ap');
    store.destroy();
  });

  it('Validate', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // README:begin
    const schema = z.object({
      email: z.string().email(),
      age: z.number().min(0).max(150),
    });

    const store = createStore({ email: '', age: 0 })
      .use(validate({
        schema,
        on: 'change', // validate after every change ('manual': only on validate())
        onError: (errors) => console.error(errors),
      }));

    const validation = store as typeof store & ValidationAPI;
    validation.validate(); // { valid, errors }
    validation.isValid();
    // README:end
    expect(validation.validate()).toEqual({
      valid: false,
      errors: [expect.objectContaining({ path: ['email'], message: 'Invalid email' })],
    });
    expect(validation.isValid()).toBe(false);
    error.mockClear();
    store.setState({ age: 200 });
    expect(error).toHaveBeenCalledTimes(1);
    store.setState({ email: 'ada@example.com', age: 36 });
    expect(validation.isValid()).toBe(true);
    expect(validation.validate()).toEqual({ valid: true, errors: [] });
  });

  it('Async Actions', async () => {
    const fetch = stubFetch([{ id: 1 }]);
    // README:begin
    const store = createStore({ data: null as unknown, loading: false, error: null as unknown });

    const api = store.action('fetch', async (_state, url: string) => {
      store.setState({ loading: true, error: null });
      try {
        const res = await fetch(url);
        return { data: await res.json(), loading: false };
      } catch (error) {
        return { error, loading: false };
      }
    });

    await api.fetch('/api/users'); // `api` is `store`, typed with the new action
    // README:end
    expect(fetch).toHaveBeenCalledWith('/api/users');
    expect(store.getState()).toMatchObject({ data: [{ id: 1 }], loading: false, error: null });
    fetch.mockRejectedValueOnce(new Error('offline'));
    expect(api).toBe(store);
    // At runtime the action is on the state too; the builder's type does not add it to getState()
    const onState = (api.getState() as unknown as { fetch: (url: string) => Promise<void> }).fetch;
    await onState('/api/users');
    expect(store.getState()).toMatchObject({ error: new Error('offline'), loading: false });
  });

  it('TypeScript', () => {
    // README:begin
    interface User {
      id: number;
      name: string;
    }

    interface State {
      count: number;
      user: User | null;
    }

    const initialState: State = { count: 0, user: null };

    const store = createStore(initialState, {
      increment: (s) => ({ count: s.count + 1 }),
      setUser: (_s, user: User) => ({ user }),
    });

    store.setUser({ id: 1, name: 'Ada' }); // typed arguments
    const plain: Store<State> = createStore<State>({ count: 0, user: null });
    // README:end
    expectTypeOf(store.setUser).parameter(0).toEqualTypeOf<User>();
    expect(store.getState().user).toEqual({ id: 1, name: 'Ada' });
    store.increment();
    expect(store.getState().count).toBe(1);
    expect(plain.getState()).toEqual({ count: 0, user: null });
  });

  it('Testing', async () => {
    // README:begin
    // Isolated test store with a spy and assertions
    const { store, spy, assert, destroy } = createTestStore({
      initialState: { count: 0 },
    });
    store.setState({ count: 1 });
    assert.toEqual({ count: 1 });
    spy?.changes.length; // 1

    // Spy on an existing store
    const otherSpy = spyOnStore(store);
    const reached = otherSpy.waitFor((s) => s.count > 1); // rejects after 5 s
    store.setState({ count: 2 });
    await reached; // { count: 2 }

    // Track calls
    const increment = mockAction((n: number) => n + 1);
    increment(1);
    increment.callCount; // 1

    // JSON snapshot of the state
    expect(snapshot(store)).toMatchSnapshot();
    destroy();
    // README:end
    expect(spy?.changes.map((change) => change.state)).toEqual([{ count: 1 }, { count: 2 }]);
    expect(otherSpy.changes).toHaveLength(1);
    expect(increment.callCount).toBe(1);
    expect(increment.calls).toEqual([[1]]);
    expect(() => store.getState()).toThrow('Cannot use destroyed store');
  });
});

describe('README drift guard', () => {
  const readme = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8');
  const blocks = [
    ...readme.matchAll(/```(?:typescript|ts|tsx|js|javascript)\n([\s\S]*?)```/g),
  ].map((m) => m[1]!);

  it('every README example is reproduced verbatim in this file', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'tests/readme/readme-examples.test.tsx'),
      'utf8'
    );
    const normalize = (text: string) =>
      text
        .split('\n')
        .filter((line) => !line.startsWith('import '))
        .join('\n')
        .replace(/\s+/g, ' ')
        .trim();
    const reproduced = [
      ...source.matchAll(/\/\/ README:begin\n([\s\S]*?)\/\/ README:end/g),
    ].map((m) => normalize(m[1]!));
    // The Installation block holds only an import line, checked by the next test
    const importOnly = blocks.filter((block) => normalize(block) === '');
    expect(importOnly).toEqual(["import { createStore, persist } from '@oxog/state/vanilla';\n"]);
    for (const block of blocks) {
      const code = normalize(block);
      if (code !== '') expect(reproduced, code.slice(0, 60)).toContain(code);
    }
    expect(blocks).toHaveLength(27);
    expect(reproduced).toHaveLength(26);
  });

  it('every name a README block imports is exported by that entry point', async () => {
    const entries: Record<string, Record<string, unknown>> = {
      '@oxog/state': await import('../../src/index.js'),
      '@oxog/state/vanilla': await import('../../src/vanilla.js'),
    };
    // Not a dependency: the Validate example runs against the `z` stand-in above
    const external = new Set(['zod']);
    const imports = blocks.flatMap((block) => [
      ...block.matchAll(/^import \{([^}]*)\} from '([^']+)';$/gm),
    ]);
    expect(imports.length).toBeGreaterThan(0);
    for (const [, names, from] of imports) {
      if (external.has(from!)) continue;
      const entry = entries[from!];
      expect(entry, `unknown entry ${from}`).toBeDefined();
      for (const name of names!.split(',').map((n) => n.trim())) {
        // Type-only imports have no runtime value; the hoisted imports above type-check them
        if (name === '' || name.startsWith('type ')) continue;
        expect(entry, `${name} from ${from}`).toHaveProperty(name);
      }
    }
  });
});
