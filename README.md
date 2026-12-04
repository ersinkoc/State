# @oxog/state

[![npm version](https://img.shields.io/npm/v/@oxog/state.svg)](https://www.npmjs.com/package/@oxog/state)
[![Bundle Size](https://img.shields.io/bundlephobia/minzip/@oxog/state)](https://bundlephobia.com/package/@oxog/state)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Zero-dependency reactive state management for any framework.

## Features

- **Zero Dependencies** - No runtime dependencies (React is an optional peer for the hooks)
- **Framework Agnostic** - Works with React, Vue, Svelte, or vanilla JS
- **TypeScript Native** - Built with strict mode; actions are typed from their definitions
- **Plugin System** - Extend with persist, devtools, history, sync, logger, effects, validate
- **Slices & Computed** - Modular state organization with derived values
- **Store Federation** - Combine multiple stores for large applications
- **Small** - About 3 KB gzipped for the core store when tree-shaken
- **ESM, CommonJS and a CDN build** - `import`, `require()` or `<script>` (`window.OxogState`)

## Installation

```bash
npm install @oxog/state
```

```bash
yarn add @oxog/state
```

```bash
pnpm add @oxog/state
```

The main entry `@oxog/state` also exports the React hooks, so it imports
`react` (>= 18). Without React (Node.js, Vue, Svelte, plain DOM) import from
`@oxog/state/vanilla`: the same API without the hooks, and it never imports
`react`.

```typescript
import { createStore, persist } from '@oxog/state/vanilla';
```

## Quick Start

```tsx
import { createStore, useStore } from '@oxog/state';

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
```

## API Reference

### Core

#### `createStore(initialState, actions?)`

Creates a reactive store. Actions can be defined in three ways; each one is
bound to the store and available both as `store.name(...args)` and as
`store.getState().name(...args)`.

```typescript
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
```

An action that returns nothing (`undefined`) does not update the state or
notify subscribers.

#### `batch(fn)`

Batch multiple updates into a single notification.

```typescript
import { batch } from '@oxog/state';

batch(() => {
  store.setState({ count: 1 });
  store.setState({ name: 'John' });
}); // Single notification
```

### Store Methods

| Method | Description |
|--------|-------------|
| `getState()` | Get the current state |
| `setState(partial)` | Shallow-merge a partial object (or the result of `(state) => partial`) |
| `merge(partial)` | Deep merge state |
| `reset()` | Reset to the initial state |
| `subscribe(listener)` | Call `listener(state, prevState)` on every change |
| `subscribe(selector, listener, equalityFn?)` | Call `listener(value, prevValue)` when the selected value changes (default equality: shallow) |
| `use(plugin)` | Add a plugin |
| `destroy()` | Clean up the store and its plugins |

Notes on subscriber semantics:

- A listener that throws is reported (`console.error('Store error:', …)` and the
  plugins' `onError`) and does not stop the other listeners. An `async`
  listener whose promise rejects is reported the same way; errors from plugin
  hooks and computed / federation listeners are logged with `console.error`.
- A `setState` called from inside a listener is delivered after the current
  notification pass, so every listener sees the changes in order and ends on
  the latest state.
- A listener added during a notification is first called for the next change.
- `getState()` returns the live state object. Treat it as read-only: mutating
  it bypasses subscribers. Use `setState`, `merge` or the `immer` plugin.
- Using a destroyed store, registering a plugin name twice or a missing plugin
  dependency throws a `StoreError` (an `Error` with a `code` from
  `StoreErrorCode`, e.g. `StoreErrorCode.STORE_DESTROYED`).

### React Hooks

#### `useStore(store, selector?, equalityFn?)`

Subscribe to store state in React components (built on `useSyncExternalStore`).

```typescript
// Full state
const state = useStore(store);

// With selector
const count = useStore(store, (s) => s.count);

// With custom equality: no re-render while the user id stays the same
const user = useStore(store, (s) => s.user, (a, b) => a?.id === b?.id);
```

Selectors may return new objects or arrays: the result is compared with the
equality function (shallow by default) and the previous value is reused when
equal, so this does not cause extra renders or render loops.

#### `useShallow(selector)` <sup>v1.2</sup>

Wrap selectors returning objects so the same reference is returned while the
values are shallowly equal.

```typescript
import { useStore, useShallow } from '@oxog/state';

const data = useStore(store, useShallow((s) => ({ a: s.a, b: s.b })));
```

#### `useStoreSelector(store, selectors)` <sup>v1.2</sup>

Select multiple values with named selectors.

```typescript
import { useStoreSelector } from '@oxog/state';

const { userCount, totalRevenue } = useStoreSelector(store, {
  userCount: (s) => s.users.length,
  totalRevenue: (s) => s.orders.reduce((sum, o) => sum + o.total, 0),
});
```

#### `useStoreActions(store, ...actionNames)` <sup>v1.2</sup>

Get multiple actions with stable references.

```typescript
import { useStoreActions } from '@oxog/state';

const { increment, decrement } = useStoreActions(store, 'increment', 'decrement');
```

#### `useSetState(store)` <sup>v1.2</sup>

Get a stable setState function for partial updates.

```tsx
import { useSetState } from '@oxog/state';

function Form() {
  const setState = useSetState(store);

  return <input onChange={(e) => setState({ name: e.target.value })} />;
}
```

#### `useTransientSubscribe(store, selector, callback, equalityFn?)` <sup>v1.2</sup>

Subscribe to state changes without causing re-renders.

```tsx
import { useTransientSubscribe } from '@oxog/state';

function Analytics() {
  useTransientSubscribe(
    store,
    (s) => s.pageViews,
    (views) => analytics.track('page_view', { count: views })
  );

  return <div>Tracking active</div>;
}
```

#### `useCreateStore(initialState)`

Create a store scoped to the component lifecycle.

```typescript
function MyComponent() {
  const store = useCreateStore({ count: 0 });
  // The store is destroyed after the component unmounts (StrictMode safe)
}
```

#### `useAction(store, actionName)`

Get a stable action reference.

```typescript
const increment = useAction(store, 'increment');
```

## Patterns <sup>v1.2</sup>

### Slices

Organize state into modular slices. A slice creator receives `set` and `get`
and returns state values and action functions.

```typescript
import { createSlice, combineSlices, resetSlices } from '@oxog/state';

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
```

`createNamespacedSlice(namespace, creator)` keeps a slice's state under
`state[namespace]`; `extendStore(store, ...slices)` adds slices to an existing
store.

### Computed Values

Derive memoized values from a store.

```typescript
import { createStore, computed } from '@oxog/state';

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
```

Reading a computed value is always up to date, also from inside another
store listener. `combineComputed([a, b], ([a, b]) => …)` derives from several
computed values without observing a half-updated combination.

### Store Federation

Combine multiple stores into a unified interface.

```typescript
import { createStore, createFederation } from '@oxog/state';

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
```

`transaction(fn)` and `transactionAsync(fn)` update several stores with one
federation notification, and restore every store to its state from before the
transaction if `fn` throws or rejects. `transaction(fn)`, also when nested,
needs a synchronous `fn`: it throws for an `async` one.

Async transactions on the same federation are not isolated from each other or
from synchronous ones. A `transactionAsync()` or `transaction()` started while a
`transactionAsync()` is still pending does not get its own snapshot: it joins
the pending transaction. As a result:

- if the pending transaction fails, its rollback also undoes the changes of the
  one that joined it, even though that one already returned or resolved;
- if the joining transaction fails, its changes are not rolled back (the pending
  transaction keeps and commits them).

Await each transaction before starting the next one, or queue them yourself:

```typescript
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
```

Outside production (`process.env.NODE_ENV !== 'production'`), the federation
logs a `console.warn` once when a `transactionAsync()` or `transaction()` starts
while a `transactionAsync()` is pending. Inside a transaction callback, update
the stores directly instead of calling `transactionAsync()` or `transaction()`
again: a nested call made after an `await` in the callback looks the same as an
overlapping one and also triggers the warning (it still runs as part of the
outer transaction).

## Plugins

### Persist

Persist state to `localStorage` (the default) or any storage with
`getItem`/`setItem`/`removeItem`.

```typescript
import { createStore, persist } from '@oxog/state';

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
```

Hydration ignores `__proto__` keys in stored data, corrupt stored data is
reported through `onPersistError` (or `console.error`) instead of throwing,
and write errors such as a full storage quota are reported the same way.
Without `window` (SSR) the default storage does nothing. With `writeDebounce`,
a write that is still pending when the store is destroyed is saved right away.

### DevTools

Connect to the Redux DevTools Extension. Without the extension the plugin does
nothing.

```typescript
import { createStore, devtools } from '@oxog/state';

const store = createStore({ count: 0 })
  .use(devtools({ name: 'My Store' }));
```

Time travel (jump, commit, rollback, reset) applies the state DevTools sends.

### History

Add undo/redo functionality.

```typescript
import { createStore, history, hasHistory } from '@oxog/state';

const store = createStore({ count: 0 })
  .use(history({ limit: 50 }));

store.setState({ count: 1 });
store.setState({ count: 2 });
if (hasHistory(store)) {
  store.undo(); // { count: 1 }
  store.redo(); // { count: 2 }
}
```

Undo and redo restore the recorded state exactly: keys added after it are removed
(actions stay). With `history({ keys: [...] })` only the tracked keys are restored
or removed; the other keys keep their current value.

### Sync

Synchronize state across browser tabs (BroadcastChannel). Every local change is
sent to the other tabs. A newly opened tab does not broadcast its initial
state; it asks the open tabs for theirs and takes the first reply (unless it
has changed its state in the meantime). Action functions are not sent.

```typescript
import { createStore, sync } from '@oxog/state';

const store = createStore({ count: 0 })
  .use(sync({ channel: 'my-app' }));
```

### Immer-style updates

```typescript
import { createStore, immer, produce } from '@oxog/state';

const store = createStore({ todos: [{ text: 'a', done: false }] }).use(immer());

// With the plugin, setState also accepts a recipe that mutates a draft
// (in TypeScript, cast setState or use produce directly).
store.setState(produce(store.getState(), (draft) => {
  for (const todo of draft.todos) todo.done = true;
  draft.todos.push({ text: 'b', done: false });
}));
```

`produce` copies only what changed (untouched branches keep their identity) and
never mutates the base state.

### Logger <sup>v1.2</sup>

Development logging with diff, timestamps, and filtering.

```typescript
import { createStore, logger } from '@oxog/state';

const store = createStore({ count: 0 })
  .use(logger({
    level: 'debug',
    collapsed: true,
    diff: true,
    timestamp: true,
    filter: (state, prevState) => state.count > 0,
  }));
```

### Effects <sup>v1.2</sup>

Reactive side effects with debounce, cleanup and cancellation.

```typescript
import { createStore, effects, createEffect } from '@oxog/state';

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
```

When the selected value changes again, the previous run becomes inactive: its
`signal` is aborted, `isActive()` returns `false`, and its `setState` calls are
ignored, so a slow earlier request cannot overwrite a newer result. Cleanup
functions returned by an effect run before the next run and when the store is
destroyed.

### Validate <sup>v1.2</sup>

Schema-agnostic validation with Zod, Yup, or custom validators.

```typescript
import { createStore, validate, type ValidationAPI } from '@oxog/state';
import { z } from 'zod';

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
```

Validation runs after the state has changed; it reports errors but does not
reject updates. `throwOnError: true` makes `validate()` throw.

## Async Actions

Actions can be async: the resolved partial state is applied.

```typescript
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
```

The `state` argument is the state when the action was called. If an async
action can run concurrently, read `store.getState()` after `await`, or guard
against out-of-order results (the `effects` plugin does this for you).

## TypeScript

Types are inferred from the initial state and the actions.

```typescript
import { createStore, type Store } from '@oxog/state';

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
```

## Testing <sup>v1.2</sup>

Testing utilities for stores.

```typescript
import { createTestStore, spyOnStore, mockAction, snapshot } from '@oxog/state';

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
```

## CDN

```html
<script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
<script src="https://unpkg.com/@oxog/state/dist/iife/index.global.js"></script>
<script>
  const store = OxogState.createStore({ count: 0 });
</script>
```

React is only needed for the hooks; the global build uses `window.React`.

## Browser Support

- Chrome 66+
- Firefox 57+
- Safari 12.1+
- Edge 79+

## Documentation

Full documentation available at [state.oxog.dev](https://state.oxog.dev)

## License

MIT
