/**
 * @oxog/state/vanilla - the store API without the React hooks.
 *
 * Everything the main entry exports except the hooks (`useStore`, ...). This
 * entry never imports `react`, so it works in projects without React
 * (Node.js, Vue, Svelte, plain DOM). The main entry `@oxog/state` re-exports
 * all of it and adds the hooks.
 *
 * @example
 * ```typescript
 * import { createStore } from '@oxog/state/vanilla';
 *
 * const store = createStore({ count: 0 }, {
 *   increment: (state) => ({ count: state.count + 1 }),
 * });
 * store.subscribe((state) => console.log(state.count));
 * store.increment();
 * ```
 *
 * @module @oxog/state/vanilla
 */

// Core
export { createStore, batch, StoreError, StoreErrorCode } from './store.js';
export type { Store, StoreBuilder, StoreOptions } from './store.js';

// Enhanced subscription
export {
  subscribeWithOptions,
  createSubscriber,
  subscribeToMany,
  subscribeOnce,
} from './subscribe.js';
export type { SubscribeOptions } from './subscribe.js';

// Computed values
export {
  computed,
  combineComputed,
  memoizeSelector,
} from './computed.js';
export type { Computed, ComputedOptions } from './computed.js';

// Slices pattern
export {
  createSlice,
  combineSlices,
  createNamespacedSlice,
  extendStore,
  resetSlices,
} from './slices.js';
export type {
  SetSlice,
  GetSlice,
  SliceCreator,
  SliceDefinition,
} from './slices.js';

// Store Federation
export {
  createFederation,
  createFederatedSelector,
  createFederatedComputed,
  waitForFederated,
} from './federation.js';
export type {
  StoreState,
  FederatedState,
  FederationListener,
  TransactionFn,
  FederationOptions,
  Federation,
} from './federation.js';

// Plugins
export {
  persist,
  devtools,
  history,
  sync,
  immer,
  selector,
  logger,
  createLogger,
  effects,
  createEffect,
  createSimpleEffect,
  combineEffects,
  createDebouncedEffect,
  validate,
  createValidator,
  combineValidators,
  createFieldValidator,
  createAsyncValidator,
  sessionStorage,
  createStorage,
  hasHistory,
  triggerSync,
  produce,
} from './plugins/index.js';

// Types
export type {
  Action,
  Actions,
  BoundAction,
  BoundActions,
  CreatedStore,
  InlineActions,
  StateWithActions,
  StateWithoutInlineActions,
  DeepPartial,
  EqualityFn,
  Listener,
  Plugin,
  Selector,
  StorageLike,
  StoreError as StoreErrorClass,
} from './types.js';

// Utilities
export {
  deepClone,
  deepEqual,
  shallowEqual,
  deepMerge,
  isFunction,
  pick,
  omit,
  identity,
} from './utils/index.js';

// Plugin types
export type {
  PersistOptions,
  DevtoolsOptions,
  HistoryOptions,
  SyncOptions,
  SelectorOptions,
  HistoryStore,
} from './plugins/types.js';
export type { LogLevel, LoggerOptions } from './plugins/logger.js';
export type {
  EffectCleanup,
  EffectFn,
  EffectUtils,
  EffectDefinition,
  EffectsOptions,
} from './plugins/effects.js';
export type {
  ValidationError,
  ValidationResult,
  ValidatorFn,
  ValidateOptions,
  ValidationAPI,
  ValidationTiming,
} from './plugins/validate.js';

// Testing utilities
export {
  createMockStorage,
  spyOnStore,
  assertState,
  createTestStore,
  delay,
  flushMicrotasks,
  mockAction,
  snapshot,
  stateDiff,
} from './testing.js';
export type {
  MockStorage,
  StateChange,
  StoreSpy,
  StateAssertion,
  TestStoreOptions,
  TestStore,
  MockedAction,
} from './testing.js';

// Middleware compatibility
export {
  toMiddlewareApi,
  middlewareCompat,
  createWithMiddleware,
  createSimpleMiddleware,
  compose,
} from './compat/index.js';
export type {
  MiddlewareSetState,
  MiddlewareGetState,
  MiddlewareSubscribe,
  MiddlewareStoreApi,
  StateCreatorFn,
  MiddlewareFn,
  ExtractStateType,
  SelectorFn,
  EqualityCheck,
} from './compat/index.js';
