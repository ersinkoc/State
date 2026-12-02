/**
 * README examples, type-checked by `npm run typecheck` (tsconfig.test.json).
 * Keep in sync with README.md.
 */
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

declare const analytics: { track(event: string, data: unknown): void };
declare const localStorage: Storage;

export function quickStart() {
  const store = createStore(
    { count: 0 },
    {
      increment: (state) => ({ count: state.count + 1 }),
      incrementBy: (state, by: number) => ({ count: state.count + by }),
    }
  );
  function Counter() {
    const count = useStore(store, (s) => s.count);
    const increment = useStore(store, (s) => s.increment);
    return [count, () => increment()] as const;
  }
  store.subscribe((state) => console.log(state.count));
  store.getState().increment();
  store.incrementBy(5);
  return Counter;
}

export function coreStyles() {
  const counter = createStore({ count: 0 }, { increment: (state) => ({ count: state.count + 1 }) });
  const inline = createStore({
    count: 0,
    $increment: (state: { count: number }) => ({ count: state.count + 1 }),
  });
  inline.increment();
  const fluent = createStore({ count: 0 }).action('increment', (state) => ({
    count: state.count + 1,
  }));
  fluent.increment();
  batch(() => {
    counter.setState({ count: 1 });
  });
}

export function hooks() {
  const store = createStore(
    {
      count: 0,
      a: 1,
      b: 2,
      name: '',
      pageViews: 0,
      user: null as { id: number } | null,
      users: [] as { active: boolean }[],
      orders: [] as { total: number }[],
    },
    {
      increment: (s) => ({ count: s.count + 1 }),
      decrement: (s) => ({ count: s.count - 1 }),
    }
  );
  const state = useStore(store);
  const count = useStore(store, (s) => s.count);
  const user = useStore(
    store,
    (s) => s.user,
    (a, b) => a?.id === b?.id
  );
  const data = useStore(
    store,
    useShallow((s) => ({ a: s.a, b: s.b }))
  );
  const { userCount, totalRevenue } = useStoreSelector(store, {
    userCount: (s) => s.users.length,
    totalRevenue: (s) => s.orders.reduce((sum, o) => sum + o.total, 0),
  });
  const { increment, decrement } = useStoreActions(store, 'increment', 'decrement');
  const setState = useSetState(store);
  setState({ name: 'x' });
  useTransientSubscribe(
    store,
    (s) => s.pageViews,
    (views) => analytics.track('page_view', { count: views })
  );
  const local = useCreateStore({ count: 0 });
  const inc = useAction(store, 'increment');
  return [state, count, user, data, userCount, totalRevenue, increment, decrement, local, inc];
}

export function slices() {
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
  store.getState().logout();
  const name: string = store.getState().name;
  resetSlices(store, 'cart');
  return name;
}

export function computedValues() {
  const store = createStore({
    items: [
      { price: 10, qty: 2 },
      { price: 20, qty: 1 },
    ],
  });
  const totalItems = computed(store, (state) => state.items.reduce((sum, i) => sum + i.qty, 0));
  const totalPrice = computed(store, (state) =>
    state.items.reduce((sum, i) => sum + i.price * i.qty, 0)
  );
  const n: number = totalItems() + totalPrice();
  totalPrice.subscribe((value, prev) => console.log(`total ${prev} -> ${value}`));
  return n;
}

export function federation() {
  const userStore = createStore({ name: 'John' });
  const cartStore = createStore({ items: [] as string[] });
  const settingsStore = createStore({ theme: 'dark' });
  const federation = createFederation({
    user: userStore,
    cart: cartStore,
    settings: settingsStore,
  });
  const state = federation.getState();
  console.log(state.user.name, state.cart.items, state.settings.theme);
  federation.subscribeStore('user', (userState) => console.log('User changed:', userState.name));
  federation.subscribe((_state, _prev, changedStore) =>
    console.log(`${String(changedStore)} changed`)
  );
}

export function plugins() {
  const persisted = createStore({ count: 0, temp: '' }).use(
    persist({
      key: 'my-app',
      storage: localStorage,
      version: 1,
      migrate: (state) => state as { count: number; temp: string },
      partialize: (state) => ({ count: state.count }),
      writeDebounce: 100,
      onRehydrateStorage: (state) => console.log('Hydrated:', state),
      onPersistError: (error) => console.warn('Could not save state', error),
    })
  );
  createStore({ count: 0 }).use(devtools({ name: 'My Store' }));
  const withHistory = createStore({ count: 0 }).use(history({ limit: 50 }));
  if (hasHistory(withHistory)) {
    withHistory.undo();
    withHistory.redo();
  }
  createStore({ count: 0 }).use(sync({ channel: 'my-app' }));

  const todos = createStore({ todos: [{ text: 'a', done: false }] }).use(immer());
  todos.setState(
    produce(todos.getState(), (draft) => {
      for (const todo of draft.todos) todo.done = true;
      draft.todos.push({ text: 'b', done: false });
    })
  );

  createStore({ count: 0 }).use(
    logger({
      level: 'debug',
      collapsed: true,
      diff: true,
      timestamp: true,
      filter: (state) => state.count > 0,
    })
  );

  createStore({ searchTerm: '', results: [] as string[] }).use(
    effects({
      effects: [
        createEffect(
          'search',
          (state) => state.searchTerm,
          async (term, _prev, { setState, signal }) => {
            const res = await fetch(`/api/search?q=${term}`, { signal });
            setState({ results: (await res.json()) as string[] });
          },
          { debounce: 300 }
        ),
      ],
    })
  );

  const zodLike = {
    safeParse: (data: unknown) => ({ success: true, data }),
  };
  const validated = createStore({ email: '', age: 0 }).use(
    validate({ schema: zodLike, on: 'change', onError: (errors) => console.error(errors) })
  );
  const validation = validated as typeof validated & ValidationAPI;
  validation.validate();
  return [persisted, validation.isValid()];
}

export async function asyncActions() {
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

  await api.fetch('/api/users');
}

export function typescript() {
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
  store.setUser({ id: 1, name: 'Ada' });
  const plain: Store<State> = createStore<State>({ count: 0, user: null });
  plain.setState({ count: 1 });
}

export async function testing() {
  const { store, spy, assert, destroy } = createTestStore({ initialState: { count: 0 } });
  store.setState({ count: 1 });
  assert.toEqual({ count: 1 });
  const changes: number | undefined = spy?.changes.length;
  const otherSpy = spyOnStore(store);
  const waiting = otherSpy.waitFor((s) => s.count > 1);
  store.setState({ count: 2 });
  await waiting;
  const increment = mockAction((n: number) => n + 1);
  increment(1);
  const calls: number = increment.callCount;
  const snap = snapshot(store);
  destroy();
  return [changes, calls, snap];
}
