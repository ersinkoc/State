import type {
  Action,
  Actions,
  CreatedStore,
  DeepPartial,
  EqualityFn,
  Listener,
  Plugin,
  Selector,
  Store,
  StoreBuilder,
  StoreOptions,
} from './types.js';
import { StoreError, StoreErrorCode } from './types.js';
import { deepClone, deepMerge, shallowEqual, isFunction } from './utils/index.js';
import { createKernel, type Kernel } from './kernel.js';
import { callSafely } from './utils/internal.js';
import { sharedBatchContext as globalBatchContext, type BatchContext } from './batch-context.js';

// Export types
export type { Store, StoreBuilder, StoreOptions };
export { StoreError, StoreErrorCode } from './types.js';
export { batch } from './batch.js';

/**
 * State update function or partial object.
 */
type StateUpdate<TState> = Partial<TState> | ((state: TState) => Partial<TState>);

/**
 * A plain (whole-state) subscription.
 */
interface PlainSubscription<TState> {
  listener: Listener<TState>;
  /** State version at subscribe time; older queued notifications are skipped. */
  since: number;
}

/**
 * A selector subscription. Every call to `subscribe(selector, ...)` gets its
 * own entry so each listener keeps its own equality function and baseline.
 */
interface SelectorSubscription<TState, TSelected> {
  selector: Selector<TState, TSelected>;
  listener: Listener<TSelected>;
  equalityFn: EqualityFn<TSelected>;
  value: TSelected;
}

/**
 * A pending notification.
 */
interface PendingNotification<TState> {
  state: TState;
  prevState: TState;
  version: number;
}

/**
 * Internal store implementation.
 */
class StoreImpl<TState> implements Store<TState> {
  private state: TState;
  private initialState: TState;
  private listeners: Set<PlainSubscription<TState>> = new Set();
  private selectorSubscriptions: Set<SelectorSubscription<TState, any>> = new Set();
  private kernel: Kernel;
  private destroyed = false;
  private batchDepth = 0;
  private pendingNotify = false;
  private queuedState: TState | null = null;
  private queuedPrevState: TState | null = null;
  private actions: Actions<TState> = {};
  /** Incremented on every state change. */
  private version = 0;
  /** True while listeners are being notified. */
  private notifying = false;
  /** Notifications raised by listeners while notifying; delivered in order. */
  private notifyQueue: PendingNotification<TState>[] = [];

  constructor(initialState: TState, kernel: Kernel) {
    this.state = deepClone(initialState);
    this.initialState = deepClone(initialState);
    this.kernel = kernel;

    // Handle errors from kernel
    this.kernel.onError((error) => {
      console.error('Store error:', error);
    });
  }

  /** Get current state snapshot. */
  getState(): TState {
    this.checkNotDestroyed();
    return this.state;
  }

  /** Update state with partial object or function. */
  setState(partial: StateUpdate<TState>): void {
    this.checkNotDestroyed();

    const prevState = this.state;
    const update = typeof partial === 'function' ? partial(this.state) : partial;
    // Nothing to apply (e.g. an action that returned nothing): no notification.
    if (update === null || update === undefined) {
      return;
    }
    // A string or array would be spread into index keys ({ 0: 'x' }); a
    // number or boolean would be dropped while still notifying subscribers.
    if (typeof update !== 'object' || Array.isArray(update)) {
      throw new StoreError(
        StoreErrorCode.INVALID_STATE_UPDATE,
        `setState expects an object or a function returning one, got ${Array.isArray(update) ? 'an array' : typeof update}`
      );
    }
    this.state = { ...this.state, ...withoutProtoKey(update) };

    this.notifyOrQueue(this.state, prevState);
  }

  /** Deep merge state. */
  merge(partial: DeepPartial<TState>): void {
    this.checkNotDestroyed();

    // Same contract as setState: nothing to merge is a no-op, and a primitive
    // or array would replace the state or add index keys.
    if (partial === null || partial === undefined) {
      return;
    }
    if (typeof partial !== 'object' || Array.isArray(partial)) {
      throw new StoreError(
        StoreErrorCode.INVALID_STATE_UPDATE,
        `merge expects an object, got ${Array.isArray(partial) ? 'an array' : typeof partial}`
      );
    }

    const prevState = this.state;
    this.state = deepMerge(this.state, partial);

    this.notifyOrQueue(this.state, prevState);
  }

  /**
   * Replace the whole state (keys missing from `next` are removed).
   * Used by the history plugin to restore snapshots exactly.
   *
   * @internal
   */
  replaceState(next: TState): void {
    this.checkNotDestroyed();
    if (next === null || typeof next !== 'object' || Array.isArray(next)) {
      throw new StoreError(StoreErrorCode.INVALID_STATE_UPDATE, 'replaceState expects an object');
    }
    const prevState = this.state;
    this.state = { ...withoutProtoKey(next) };

    this.notifyOrQueue(this.state, prevState);
  }

  /** Reset to initial state. */
  reset(): void {
    this.checkNotDestroyed();
    const prevState = this.state;
    this.state = deepClone(this.initialState);

    this.notifyOrQueue(this.state, prevState);
  }

  /** Subscribe to all state changes. */
  subscribe(listener: Listener<TState>): () => void;
  /** Subscribe with selector. */
  subscribe<TSelected>(
    selector: Selector<TState, TSelected>,
    listener: Listener<TSelected>,
    equalityFn?: EqualityFn<TSelected>
  ): () => void;
  subscribe(arg1: any, arg2?: any, arg3?: any): () => void {
    this.checkNotDestroyed();

    // If first arg is a plain function (no selector), it's a simple listener
    if (arg2 === undefined && typeof arg1 === 'function') {
      const subscription: PlainSubscription<TState> = { listener: arg1, since: this.version };
      this.listeners.add(subscription);
      return () => {
        this.listeners.delete(subscription);
      };
    }

    // Otherwise, it's a selector-based subscription
    const subscription: SelectorSubscription<TState, any> = {
      selector: arg1,
      listener: arg2,
      equalityFn: arg3 || shallowEqual,
      value: (arg1 as Selector<TState, unknown>)(this.state),
    };
    this.selectorSubscriptions.add(subscription);

    return () => {
      this.selectorSubscriptions.delete(subscription);
    };
  }

  /** Register a plugin. */
  use(plugin: Plugin<TState>, options?: unknown): this {
    this.checkNotDestroyed();

    this.kernel.register(plugin, options, this);

    return this;
  }

  /** Destroy store and cleanup. */
  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;
    this.kernel.destroy().catch((error) => {
      console.error('Error destroying store plugins:', error);
    });
    this.listeners.clear();
    this.selectorSubscriptions.clear();
    this.notifyQueue = [];
    this.actions = {};
  }

  /** Add an action (for fluent builder pattern). */
  addAction<K extends string>(
    name: K,
    fn: (state: TState, ...args: any[]) => Partial<TState>
  ): this {
    (this.actions as any)[name] = fn;
    return this;
  }

  /**
   * Expose a bound action on the state object (and on the initial state, so
   * `reset()` keeps it). Construction-time only: no notification is sent.
   */
  exposeAction(name: string, fn: (...args: any[]) => unknown): void {
    if (name === '__proto__') return;
    this.state = { ...this.state, [name]: fn };
    this.initialState = { ...this.initialState, [name]: fn };
  }

  /** Get all actions. */
  getActions(): Actions<TState> {
    return this.actions;
  }

  /** Check if store is destroyed. */
  private checkNotDestroyed(): void {
    if (this.destroyed) {
      throw new StoreError(StoreErrorCode.STORE_DESTROYED, 'Cannot use destroyed store');
    }
  }

  /** Notify listeners or queue if batching. */
  private notifyOrQueue(state: TState, prevState: TState): void {
    this.version++;

    // Check if we're in a global batch context
    const inGlobalBatch = globalBatchContext.isBatching();

    if (inGlobalBatch) {
      // Register this store with the global batch context
      const managedStores = globalBatchContext.managedStores;
      if (!managedStores.has(this)) {
        managedStores.add(this);
      }
    }

    // Check if either local batching or global batching is active
    if (this.batchDepth > 0 || inGlobalBatch) {
      // Queue notification - only set prevState on first state change
      this.queuedState = state;
      if (!this.pendingNotify) {
        this.queuedPrevState = prevState;
      }
      this.pendingNotify = true;
    } else {
      // Immediate notification
      this.notify(state, prevState);
    }
  }

  /**
   * Notify all listeners.
   *
   * Re-entrant updates (a listener calling setState) are queued and delivered
   * after the current pass, so every listener sees changes in order and ends
   * on the latest state.
   */
  private notify(state: TState, prevState: TState): void {
    this.notifyQueue.push({ state, prevState, version: this.version });
    if (this.notifying) {
      return;
    }

    this.notifying = true;
    try {
      let next: PendingNotification<TState> | undefined;
      while ((next = this.notifyQueue.shift()) !== undefined) {
        this.deliver(next);
      }
    } finally {
      this.notifying = false;
      this.notifyQueue = [];
    }
  }

  /** Deliver one notification to plugins and listeners. */
  private deliver({ state, prevState, version }: PendingNotification<TState>): void {
    // Notify state change listeners
    this.kernel.emitStateChange(state, prevState);

    // Notify all-state listeners. Iterate over a snapshot: listeners added
    // during this pass wait for the next change, removed ones are skipped.
    for (const subscription of Array.from(this.listeners)) {
      if (!this.listeners.has(subscription) || subscription.since >= version) {
        continue;
      }
      callSafely(
        () => subscription.listener(state, prevState),
        (error) => this.kernel.emitError(error as Error)
      );
    }

    // Notify selector listeners
    for (const subscription of Array.from(this.selectorSubscriptions)) {
      if (!this.selectorSubscriptions.has(subscription)) {
        continue;
      }
      try {
        const newValue = subscription.selector(state);
        if (subscription.equalityFn(newValue, subscription.value)) {
          continue;
        }
        const prevValue = subscription.value;
        subscription.value = newValue;
        callSafely(
          () => subscription.listener(newValue, prevValue),
          (error) => this.kernel.emitError(error as Error)
        );
      } catch (error) {
        this.kernel.emitError(error as Error);
      }
    }
  }

  /** Flush pending notifications (end of batch). */
  flushNotifications(): void {
    if (this.pendingNotify) {
      const state = this.queuedState!;
      const prevState = this.queuedPrevState!;
      this.pendingNotify = false;
      this.queuedState = null;
      this.queuedPrevState = null;
      if (!this.destroyed) {
        this.notify(state, prevState);
      }
    }
  }

  /** Start batching. */
  beginBatch(): void {
    this.batchDepth++;
  }

  /** End batching. */
  endBatch(): void {
    this.batchDepth--;
    if (this.batchDepth === 0) {
      this.flushNotifications();
    }
  }
}

/**
 * Drop an own `__proto__` key (e.g. from `JSON.parse`) so later clones and
 * merges cannot turn it into a prototype change.
 */
function withoutProtoKey<T>(update: T): T {
  if (
    update !== null &&
    typeof update === 'object' &&
    Object.prototype.hasOwnProperty.call(update, '__proto__')
  ) {
    const copy: Record<string, unknown> = {};
    for (const key of Object.keys(update)) {
      if (key !== '__proto__') copy[key] = (update as Record<string, unknown>)[key];
    }
    return copy as T;
  }
  return update;
}

/**
 * Store builder for fluent API.
 */
class StoreBuilderImpl<TState> implements StoreBuilder<TState> {
  private store: StoreImpl<TState>;

  constructor(initialState: TState, kernel: Kernel) {
    this.store = new StoreImpl<TState>(initialState, kernel);
  }

  getState(): TState {
    return this.store.getState();
  }

  setState(partial: StateUpdate<TState>): void {
    this.store.setState(partial);
  }

  merge(partial: DeepPartial<TState>): void {
    this.store.merge(partial);
  }

  reset(): void {
    this.store.reset();
  }

  subscribe(listener: Listener<TState>): () => void;
  subscribe<TSelected>(
    selector: Selector<TState, TSelected>,
    listener: Listener<TSelected>,
    equalityFn?: EqualityFn<TSelected>
  ): () => void;
  subscribe(arg1: any, arg2?: any, arg3?: any): () => void {
    if (arg2 === undefined) {
      // It's a simple listener (no selector)
      return this.store.subscribe(arg1);
    } else {
      // It's a selector-based subscription
      return this.store.subscribe(arg1, arg2, arg3);
    }
  }

  use(plugin: Plugin<TState>, options?: unknown): this {
    this.store.use(plugin, options);
    return this;
  }

  destroy(): void {
    this.store.destroy();
  }

  action<K extends string>(name: K, fn: (state: any, ...args: any[]) => any): any {
    this.store.addAction(name, fn);

    // Bound wrapper: available as `store[name](...)` and `getState()[name](...)`.
    // It calls `this.setState` dynamically so plugins that wrap setState apply.
    const bound = (...args: any[]) => {
      const result = fn(this.getState(), ...args);
      if (result instanceof Promise) {
        return result.then((partial) => {
          this.setState(partial);
          return partial;
        });
      }
      this.setState(result);
      return result;
    };
    Object.defineProperty(bound, 'name', { value: name, configurable: true });
    (this as any)[name] = bound;
    this.store.exposeAction(name, bound);

    return this;
  }

  /** Add action (internal use). */
  addAction<K extends string>(
    name: K,
    fn: (state: TState, ...args: any[]) => Partial<TState>
  ): this {
    this.store.addAction(name, fn);
    return this;
  }

  /** Get actions (internal use). */
  getActions(): Actions<TState> {
    return this.store.getActions();
  }

  /** Start batching. */
  beginBatch(): void {
    this.store.beginBatch();
  }

  /** End batching. */
  endBatch(): void {
    this.store.endBatch();
  }

  /** Flush pending notifications. */
  flushNotifications(): void {
    this.store.flushNotifications();
  }
}

/**
 * Blocks inference of the actions from the expected return type, so a store
 * created where a `Store` is expected (`createFederation({ user: createStore(...) })`)
 * gets its actions from the `actions` argument only, as it does elsewhere.
 */
type NoInferActions<T> = [T][T extends any ? 0 : never];

/**
 * Create a new reactive store.
 *
 * Supports three action definition styles:
 * - **Inline**: Actions defined within state object (functions starting with $)
 * - **Separate**: Actions passed as second argument
 * - **Fluent**: Actions added via `.action()` method
 *
 * @typeParam TState - The type of the store state
 * @param initialState - Initial state object, may include inline actions
 * @param actions - Optional separate actions object
 * @returns A new Store instance
 *
 * @example
 * ```typescript
 * // Style A: Inline actions (prefix with $)
 * const store = createStore({
 *   count: 0,
 *   $increment: (state) => ({ count: state.count + 1 }),
 * });
 *
 * // Style B: Separate actions
 * const store = createStore(
 *   { count: 0 },
 *   { increment: (state) => ({ count: state.count + 1 }) }
 * );
 *
 * // Style C: Fluent builder
 * const store = createStore({ count: 0 })
 *   .action('increment', (state) => ({ count: state.count + 1 }));
 * ```
 */
export function createStore<
  TState,
  TActions extends { [K in keyof TActions]: Action<TState, any[]> } = {},
>(
  initialState: TState,
  // The Record part gives `state` its type inside an object literal.
  actions?: TActions & Record<string, Action<TState, any[]>>
): CreatedStore<TState, NoInferActions<TActions>>;
export function createStore<TState, TActions>(
  initialState: TState,
  actions?: TActions
): CreatedStore<TState, TActions> {
  const kernel = createKernel({ name: 'store' });

  // Handle inline actions (properties starting with $)
  const state: any = {};
  const extractedActions: Record<string, (...args: any[]) => any> = {};

  for (const key of Object.keys(initialState as object)) {
    const value = (initialState as any)[key];
    if (key === '__proto__') continue;
    if (isFunction(value) && key.startsWith('$')) {
      extractedActions[key.substring(1)] = value as (...args: any[]) => any;
    } else {
      state[key] = value;
    }
  }

  // Merge with provided actions
  const allActions: Record<string, (...args: any[]) => any> = {
    ...extractedActions,
    ...(actions as any),
  };

  // Create builder for fluent API or regular store
  const builder = new StoreBuilderImpl<TState>(state as TState, kernel);

  // Bind every action: callable as store.name(...) and getState().name(...)
  for (const [name, fn] of Object.entries(allActions)) {
    builder.action(name, fn);
  }

  // Initialize plugins
  /* c8 ignore start */
  kernel.initializeAll(builder).catch((error) => {
    console.error('Error initializing plugins:', error);
  });
  /* c8 ignore stop */

  // Return a Proxy that forwards unknown calls to the underlying store
  // This allows plugins to add methods that are accessible on the builder
  return new Proxy(builder, {
    get(target, prop) {
      if (prop in target) {
        return (target as any)[prop];
      }
      // Forward to the underlying store
      const store = (target as any).store;
      if (store && typeof store[prop] === 'function') {
        return store[prop].bind(store);
      }
      if (store && prop in store) {
        return store[prop];
      }
      return undefined;
    },
    set(target, prop, value) {
      if (prop in target || typeof value === 'function') {
        (target as any)[prop] = value;
        return true;
      }
      // Forward to the underlying store
      const store = (target as any).store;
      /* c8 ignore start */
      if (store) {
        store[prop] = value;
        return true;
      }
      return false;
      /* c8 ignore stop */
    },
  }) as unknown as CreatedStore<TState, TActions>;
}

// Export for testing
export { StoreImpl, BatchContext };
