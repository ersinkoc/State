// README examples (vanilla parts) against the installed package.
import assert from 'node:assert/strict';
import {
  createStore,
  createSlice,
  combineSlices,
  resetSlices,
  computed,
  createFederation,
  history,
  hasHistory,
  createTestStore,
  spyOnStore,
  mockAction,
  snapshot,
  sync,
} from '@oxog/state';

// Slices
const userSlice = createSlice('user', (set) => ({
  name: '',
  email: '',
  login: (name, email) => set({ name, email }),
  logout: () => set({ name: '', email: '' }),
}));
const cartSlice = createSlice('cart', (set, get) => ({
  items: [],
  addItem: (item) => set({ items: [...get().items, item] }),
}));
const sliced = combineSlices(userSlice, cartSlice);
sliced.login('John', 'john@example.com');
sliced.addItem('book');
assert.equal(sliced.getState().name, 'John');
sliced.getState().logout();
assert.equal(sliced.getState().name, '');
sliced.login('John', 'john@example.com');
resetSlices(sliced, 'cart');
assert.deepEqual(sliced.getState().items, []);
assert.equal(sliced.getState().name, 'John');

// Computed
const shop = createStore({
  items: [
    { price: 10, qty: 2 },
    { price: 20, qty: 1 },
  ],
});
const totalItems = computed(shop, (s) => s.items.reduce((sum, i) => sum + i.qty, 0));
const totalPrice = computed(shop, (s) => s.items.reduce((sum, i) => sum + i.price * i.qty, 0));
assert.equal(totalItems(), 3);
assert.equal(totalPrice(), 40);

// Federation
const userStore = createStore({ name: 'John' });
const cartStore = createStore({ items: [] });
const federation = createFederation({ user: userStore, cart: cartStore });
const userChanges = [];
federation.subscribeStore('user', (state) => userChanges.push(state.name));
userStore.setState({ name: 'Jane' });
assert.deepEqual(userChanges, ['Jane']);
assert.equal(federation.getState().user.name, 'Jane');

// History
const undoable = createStore({ count: 0 }).use(history({ limit: 50 }));
undoable.setState({ count: 1 });
undoable.setState({ count: 2 });
assert.ok(hasHistory(undoable));
undoable.undo();
assert.equal(undoable.getState().count, 1);
undoable.redo();
assert.equal(undoable.getState().count, 2);

// Sync between two "tabs"
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const tabA = createStore({ count: 0 }).use(sync({ channel: `readme-${process.pid}` }));
const tabB = createStore({ count: 0 }).use(sync({ channel: `readme-${process.pid}` }));
await sleep(20);
tabA.setState({ count: 7 });
await sleep(50);
assert.equal(tabB.getState().count, 7);
tabA.destroy();
tabB.destroy();

// Async actions
const api = createStore({ data: null, loading: false, error: null });
const withFetch = api.action('fetch', async (_state, url) => {
  api.setState({ loading: true, error: null });
  await sleep(1);
  return { data: `data from ${url}`, loading: false };
});
await withFetch.fetch('/api/users');
assert.equal(api.getState().data, 'data from /api/users');
await api.getState().fetch('/api/posts');
assert.equal(api.getState().data, 'data from /api/posts');

// Testing utilities
const { store, spy, assert: check, destroy } = createTestStore({ initialState: { count: 0 } });
store.setState({ count: 1 });
check.toEqual({ count: 1 });
assert.equal(spy.changes.length, 1);
const otherSpy = spyOnStore(store);
const waiting = otherSpy.waitFor((s) => s.count > 1);
store.setState({ count: 2 });
await waiting;
const increment = mockAction((n) => n + 1);
increment(1);
assert.equal(increment.callCount, 1);
assert.deepEqual(snapshot(store), { count: 2 });
destroy();

console.log('README examples ok');
