# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- `async` subscribers (`subscribe(listener)` and `subscribe(selector, listener)`),
  computed and federation listeners and plugin hooks (`onStateChange`, `onError`) whose
  promise rejected caused an unhandled promise rejection (which crashes Node by default).
  The rejection is now reported exactly like a synchronous throw (store listeners through
  `console.error('Store error:', …)` and the plugins' `onError`, the others with
  `console.error`).
- `federation.transaction()` nested in another transaction accepted an `async` callback,
  although a top-level `transaction()` rejects one: the outer transaction committed before
  the callback finished. It now throws the same "Async operations in transaction() are
  not supported" error (so the outer transaction rolls back). In both cases a rejection of
  the async callback is now logged instead of being left unhandled.

## [1.5.4] - 2026-12-04

### Changed

- `federation.transactionAsync()` now logs a one-time `console.warn` (outside
  `NODE_ENV=production`) when it starts while another `transactionAsync()` on the same
  federation is still pending. Such a call never got its own snapshot: it joins the pending
  transaction, so if the pending one fails, its rollback also undoes the changes of the one
  that already resolved. Behaviour is unchanged; the README now documents this and shows how
  to run transactions one after another.
- A synchronous `federation.transaction()` called while a `transactionAsync()` is pending
  joins the pending transaction the same way (its changes are undone if the pending one fails,
  although `transaction()` already returned), but it did so silently. It now triggers the same
  one-time development warning (one warning per federation for both cases). Behaviour is
  unchanged; the README documents it.

### Fixed

- Stores created inline in `createFederation()`, such as
  `createFederation({ user: createStore({ name: 'John' }) })`, typed `getState().user` as
  `never` (and rejected an inline `actions` object, or lost its actions): TypeScript inferred
  the store's actions from the expected `Store` type. `createStore()` now takes its actions only
  from its `actions` argument, so inline stores get the same types as stores created
  beforehand.
- `persist()` with an async storage (a `setItem` that returns a promise, as in the
  `createStorage()` example) let a failed write escape as an unhandled promise rejection, which
  crashes Node by default, and never called `onPersistError`. A rejected `setItem` promise is
  now reported like a synchronous storage error (`onPersistError`, or `console.error`).

## [1.5.3] - 2026-12-04

### Fixed

- A selector that returns a `Date`, `Map` or `Set` never notified when the value changed:
  `shallowEqual`, the default equality of `subscribe(selector, listener)`, `useStore`,
  `effects` and `computed`, compared only own enumerable keys, so every `Date` (and every
  `Map`, `Set` or `RegExp`) was equal to any other one, and `{}` was equal to `[]`.
  `shallowEqual` and `deepEqual` now compare dates by time, regular expressions by source
  and flags, maps by entries and sets by members, and objects of different kinds
  (different prototypes) are never equal.
- Presets made with `createLogger()` or `createSubscriber()` were replaced by options passed
  explicitly as `undefined`: `createLogger({ enabled: false })({ enabled: undefined })` logged
  anyway (for example a production logger wrapped by a component forwarding its own optional
  prop), and `createSubscriber({ debounce: 100 })(..., { debounce: undefined })` notified on
  every change. Options passed as `undefined` now keep the preset.
- `waitForFederated(federation, predicate, Infinity)` and `spyOnStore(store).waitFor(predicate,
  Infinity)` / `waitForChanges(count, Infinity)` rejected with a timeout after about 1 ms,
  because timers clamp `Infinity` (and any delay above 2147483647 ms) to ~1 ms. `Infinity` now
  means no timeout, and larger finite timeouts are capped at the timer limit.

## [1.5.2] - 2026-12-02

### Fixed

- Actions added with the fluent `.action()` builder are now typed on `getState()` (and on the state passed to selectors, `subscribe()` listeners and `useStore()`), as the README says and as separate and `$`-inline actions already were. At runtime they were always there, but `store.getState().name()` failed to compile (TS2339).

### Documentation

- README, Testing: the example awaited `spyOnStore(store).waitFor((s) => s.count > 1)`
  without changing the state, so it timed out after 5 s. It now changes the state before
  awaiting.
- README, Async Actions: the example said the action is also available as
  `store.getState().fetch(...)`, which does not type-check for an action added with
  `.action()` (the builder types it on the store only).

### Internal

- Every TypeScript/TSX example of the README runs as a test (`tests/readme/`), with a drift
  guard that fails when a README example changes without the test.

## [1.5.1] - 2026-12-02

### Fixed

- history: `undo()` / `redo()` merged the recorded state into the current one, so keys
  added after it survived the undo (`setState({ extra: 1 })`, `undo()` kept `extra`).
  They now restore the recorded state exactly and remove such keys; actions on the
  state are kept. With `keys`, only the tracked keys are restored or removed.
- The doc comment of the internal `createBatch()` showed it imported from
  `@oxog/state`, which does not export it. It now points to `batch()`.

## [1.5.0] - 2026-12-02

### Fixed

- `batch()`: a nested `batch()` that threw, with the error caught inside an outer
  `batch()`, notified subscribers right away with the partial state, so the outer
  batch delivered two notifications instead of one. The flush now waits for the
  outermost batch, as on the success path.
- `merge()` with something other than an object replaced or corrupted the state:
  a number or string became the whole state, an array added index keys, and
  `undefined` wiped the state. It now throws a `StoreError` with code
  `INVALID_STATE_UPDATE`, like `setState`; `null` / `undefined` are a silent
  no-op. persist hydrates through `merge()`, so stored data that is not an
  object (`42`, `"x"`, `[1]`, `{ "state": 7 }`) is now reported through
  `onPersistError` as corrupt instead of replacing the state.
- history: with `keys`, `undo()` / `redo()` also restored the keys that are not
  tracked to stale values, discarding later changes to them. They now restore
  only the tracked keys.

## [1.4.0] - 2026-12-02

### Changed

- `typesVersions` maps `@oxog/state/vanilla` to `dist/vanilla.d.ts`, so TypeScript with
  `moduleResolution: "node"` (node10) finds its types too.

### Internal

- Tooling: adopted oxog-standard (ESLint 10 with typescript-eslint recommended-type-checked
  on the shared base config, shared tsconfig base, managed CI for Node 18 to 26 and Trusted
  Publishing release workflow, packed-archive checks with publint and Are The Types Wrong).
  The 1.x lint policy that allows `any` at the generic state boundaries is kept, together
  with the type-checked `no-unsafe-*` rules that follow from it.
- Lint fixes are type-level (redundant assertions removed); emitted code differs only by
  `void` on two intentionally unawaited calls and one dead initial value. Type declarations
  are unchanged.

## [1.3.2] - 2026-12-01

### Fixed

- `setState` with something other than an object (or an updater returning one)
  corrupted or silently skipped the update: a string or array was spread into the
  state as index keys (`setState('x')` → `{ 0: 'x', ... }`), and a number or
  boolean was dropped while subscribers were still notified. Such updates now throw
  a `StoreError` with code `StoreErrorCode.INVALID_STATE_UPDATE` (until now never
  thrown) and leave the state alone. `null` / `undefined` remain a silent no-op.
- The `StoreErrorCode.ACTION_ERROR` doc comment now says it is reserved and never
  thrown: an error thrown by an action reaches the caller unchanged, as before.

## [1.3.1] - 2026-12-01

### Added

- `@oxog/state/vanilla` entry point: the same API as `@oxog/state` without the
  React hooks. It never imports `react`, so it works in projects without React
  (Node.js, Vue, Svelte, plain DOM) with ESM, CommonJS and bundlers. The main
  entry is unchanged and still exports the hooks.

### Fixed

- The package could not be loaded without React although `react` is an
  optional peer dependency: `@oxog/state` imports `react` for the hooks. Use
  `@oxog/state/vanilla` when React is not installed.
- sync: a newly opened tab broadcast its initial state and overwrote the state
  of every open tab (data loss). A new tab now asks the open tabs for their
  state and takes the first reply instead; a tab that changes its state before
  the reply arrives keeps its change.
- `combineSlices` / `extendStore`: slice actions were only methods of the store
  although the types put them on the state. They are now on the state as well
  (`store.getState().increment()`, `useStore(store, (s) => s.increment)`), as
  for `createStore` actions, also after `reset()`.
- persist: a write still pending under `writeDebounce` when the store was
  destroyed was dropped; it is now saved on `destroy()`.
- `StoreError` and `StoreErrorCode` were exported but never thrown. Using a
  destroyed store (`STORE_DESTROYED`), a duplicate plugin (`PLUGIN_EXISTS`), a
  missing plugin dependency (`PLUGIN_DEPENDENCY_MISSING`), an invalid plugin
  (`INVALID_PLUGIN`, new) and a plugin whose `install` throws
  (`PLUGIN_INSTALL_FAILED`, new; original error in `cause`) now throw a
  `StoreError`. It is still an `Error` with the same message.
- Examples in `examples/` and `llms.txt` that did not compile or did not match
  the API were corrected; `npm run typecheck` now type-checks the examples.

## [1.3.0] - 2026-11-30

### Fixed

- `batch()` exported from the package was a placeholder that ran the function
  without batching; it now delivers a single notification per store.
- Actions (inline `$name`, the separate `actions` object, and `.action()`) are
  now available on the state as documented: `store.getState().increment()`
  and `useStore(store, (s) => s.increment)` work (previously `undefined`).
- A `setState` called from a listener is delivered after the current
  notification pass: listeners no longer receive an older state after a newer
  one, and selector listeners end on the latest value.
- A selector or equality function that throws no longer aborts `setState`
  and skips the remaining listeners; the error is reported like a listener
  error.
- Selector subscriptions that use the same selector function no longer share
  one entry: each keeps its own equality function and previous value.
- Listeners added during a notification are first called for the next change.
- Prototype pollution: `__proto__` keys in persisted data, `merge()`,
  `deepMerge`, `deepClone` and `setState` can no longer change the prototype of
  the state object.
- persist: write errors from the default `localStorage`/`sessionStorage`
  storage (for example a full quota) are reported through `onPersistError` /
  `console.error` instead of being silently ignored.
- immer / `produce`: changes to nested objects were lost, array methods such
  as `push` mutated the original state, and the plugin ignored updaters that
  return a partial state. `produce` is now copy-on-write with structural
  sharing and never mutates its input.
- sync: local changes were never broadcast to other tabs (only the initial
  state was). Changes are now broadcast, without echo loops; action functions
  are left out of messages so `postMessage` does not fail.
- effects: a superseded async run could overwrite the result of a newer run
  (`isActive()` returned `true` for every run). Each run now has its own
  active flag and `AbortSignal`; writes from inactive runs are ignored, cleanup
  returned by a superseded async run is called, and effect cleanups and
  pending debounced runs are cleaned up when the store is destroyed.
- devtools: time travel jumped to the wrong state (off by one) and sent the
  jump back to DevTools as a new action; it now applies the state DevTools
  sends, and unsubscribes on destroy.
- history: `undo()`/`redo()` inside `batch()` was recorded as a new change.
- computed: reading a computed value from another store listener could return
  a stale value, and `combineComputed` emitted inconsistent intermediate values
  (diamond glitch).
- selector plugin: `getState()` returned the same object forever (so
  `useStore(store)` never re-rendered) and an object without enumerable keys.
- `resetSlices(store, ...names)` reset the whole store; it now resets only the
  named slices of stores built with `combineSlices`/`extendStore`.
- `subscribeOnce` with `fireImmediately` fired twice.
- React: `useStore` with a selector that returns a new object/array caused an
  infinite render loop ("Maximum update depth exceeded"); the equality
  function is now used to keep the previous selection. `useCreateStore` no
  longer destroys its store under StrictMode's simulated unmount.
  `useTransientSubscribe` no longer resubscribes on every render.
- The IIFE/CDN build (`dist/iife/index.global.js`) bundled a development copy
  of React and failed to load in browsers (`process is not defined`); it now
  uses the global `React` when present.
- Types: separate actions are typed from the state (`(state, ...args)` gets
  the state type, bound actions keep their argument types), actions with
  arguments are accepted, `createStore<State, Actions>` works with interfaces,
  plugin factories (`effects`, `logger`, `selector`, `validate`, ...) infer the
  state type from `store.use(...)`, `combineSlices` returns the combined state
  instead of a union, `deepMerge` accepts new keys, and validator helpers
  return `ValidationResult`.

### Added

- `EffectUtils.signal` (an `AbortSignal` per effect run), as described in the
  README.
- `federation.subscribeStore(name, listener)`, as described in the README.
- `"./package.json"` export.

### Changed

- `getState()` now includes the bound action functions of stores created with
  actions. Code that deep-compares or serializes the whole state may see the
  extra function properties (`JSON.stringify` and persist skip them).
- An action (or `setState` updater) that returns `undefined` no longer
  triggers a notification.
- The exported `sessionStorage` adapter's `setItem` now throws storage errors
  instead of ignoring them (persist reports them).
- `useCreateStore` destroys its store in a microtask after unmount.
- Effects: `setState` from a superseded or cancelled run is ignored.
- The README examples were rewritten to match the actual API (slices,
  computed values, effects, validate, logger, testing utilities, async
  actions, TypeScript); the core bundle size claim was corrected to about
  3 KB gzipped.
- Tooling: working ESLint configuration for `src` and `tests`, test files are
  type-checked, coverage now covers every source module with enforced
  thresholds, a packaging check (`npm run test:package`) and CI were added.
  Publishing happens from the manual `publish.yml` workflow.

## [1.2.0] - 2026-01-08

### Added

#### Patterns
- **Slices** - Modular state organization with `createSlice()` for namespaced state and actions
- **Computed Values** - Memoized derived values with `computed()` function
- **Store Federation** - Combine multiple stores with `createFederation()` for large applications

#### React Hooks
- `useShallow()` - Wrap selectors returning objects to prevent unnecessary re-renders with shallow equality
- `useStoreSelector()` - Select multiple values with named selectors, each tracked independently
- `useStoreActions()` - Get multiple actions at once with stable references
- `useSetState()` - Get a stable setState function for partial updates
- `useTransientSubscribe()` - Subscribe to state changes without causing re-renders (for analytics, side effects)

#### New Plugins
- **logger** - Development logging with diff, timestamps, collapsed groups, and custom filtering
- **effects** - Reactive side effects with `createEffect()`, debounce, cleanup, and abort signal support
- **validate** - Schema-agnostic validation supporting Zod, Yup, or custom validators with timing control

#### Enhanced Persist Plugin
- `version` - State versioning for migrations
- `migrate` - Migration function between versions
- `partialize` - Select which state to persist
- `encrypt/decrypt` - Optional encryption/decryption functions
- `writeDebounce` - Debounce writes to storage
- `onRehydrateStorage` - Callback when state is hydrated
- `onHydrationComplete` - Callback after hydration completes
- `onPersistError` - Error handling callback

#### Testing Utilities
- `createTestStore()` - Create isolated store instances for testing
- `mockStore()` - Create mock stores with action call tracking
- `getStoreSnapshot()` / `restoreStoreSnapshot()` - Snapshot testing support
- `mockStorage()` - Mock storage for persist plugin testing

#### Middleware Compatibility
- Generic middleware compatibility layer for third-party middleware integration

### Changed
- Improved `useStoreSelector` implementation with proper memoization to prevent infinite loops
- Enhanced TypeScript types with `InferSliceState`, `InferSliceActions`, `InferFederationState`

### Fixed
- Fixed `useStoreSelector` infinite re-subscription issue with `useCallback` memoization

## [1.0.0] - 2026-01-04

### Added

- Initial release of @oxog/state
- Core store functionality with `createStore()`, `getState()`, `setState()`, `merge()`, `reset()`, `destroy()`
- Subscription system with selector support and equality functions
- Batch updates with `batch()` function
- Plugin system with lifecycle hooks
- Built-in plugins:
  - `persist` - State persistence to localStorage/sessionStorage
  - `devtools` - Redux DevTools integration
  - `history` - Undo/redo functionality
  - `sync` - Cross-tab synchronization via BroadcastChannel
  - `immer` - Immutable updates with mutable syntax
  - `selector` - Computed/derived values
- React integration with `useStore()`, `useCreateStore()`, `useAction()` hooks
- Full TypeScript support with strict mode
- Zero runtime dependencies
- 100% test coverage
