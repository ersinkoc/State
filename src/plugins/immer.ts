/**
 * Immer plugin - Immutable updates with mutable syntax.
 *
 * Uses Proxy to enable writing immutable state updates with mutable syntax.
 *
 * @example
 * ```typescript
 * import { createStore, immer } from '@oxog/state';
 *
 * const store = createStore({
 *   users: [{ name: 'John', age: 30 }]
 * }).use(immer());
 *
 * // Now you can write mutable-style updates
 * store.setState((draft) => {
 *   draft.users[0].age = 31; // Mutate draft directly
 * });
 * ```
 */

import type { Plugin, Store } from '../types.js';

/** Marker used to read the internal state of a draft proxy. */
const DRAFT_STATE = Symbol('oxog-state.draft');

/**
 * Bookkeeping for one draft (one object or array of the base state).
 */
interface DraftState {
  /** The original, never mutated value. */
  base: any;
  /** Shallow copy, created on the first write (copy-on-write). */
  copy: any;
  /** Parent draft; a write here also copies every ancestor. */
  parent: DraftState | null;
  /** Lazily created drafts for nested base values. */
  children: Map<PropertyKey, DraftState>;
  /** The proxy handed to the recipe. */
  proxy: any;
  /** Memoized finalized value. */
  finalized: boolean;
  result: any;
}

/** Plain objects and arrays are drafted; everything else is used as-is. */
function isDraftable(value: unknown): value is object {
  if (value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) return true;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function getDraftState(value: unknown): DraftState | undefined {
  if (value === null || typeof value !== 'object') return undefined;
  return (value as any)[DRAFT_STATE] as DraftState | undefined;
}

function latest(state: DraftState): any {
  return state.copy ?? state.base;
}

function hasOwn(target: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

function shallowCopy(base: any): any {
  if (Array.isArray(base)) return base.slice();
  // Spread defines own data properties, so an own "__proto__" key stays data.
  return Object.getPrototypeOf(base) === null
    ? Object.assign(Object.create(null), base)
    : { ...base };
}

function markChanged(state: DraftState): void {
  if (state.copy === null) {
    state.copy = shallowCopy(state.base);
    if (state.parent) markChanged(state.parent);
  }
}

function createDraft(base: any, parent: DraftState | null): DraftState {
  const state: DraftState = {
    base,
    copy: null,
    parent,
    children: new Map(),
    proxy: null,
    finalized: false,
    result: undefined,
  };

  // A blank target keeps proxy invariants independent of the (possibly
  // frozen) base; every trap reads from the latest copy.
  const target = Array.isArray(base) ? [] : {};
  state.proxy = new Proxy(target, {
    get(_target, prop) {
      if (prop === DRAFT_STATE) return state;
      const source = latest(state);
      const value = Reflect.get(source, prop, state.proxy);
      if (!hasOwn(source, prop) || !isDraftable(value)) return value;
      // Only values still shared with the base are drafted; values assigned
      // during the recipe are new and returned as they are.
      if (value !== state.base[prop]) return value;
      let child = state.children.get(prop);
      if (!child) {
        child = createDraft(value, state);
        state.children.set(prop, child);
      }
      return child.proxy;
    },
    set(_target, prop, value) {
      if (prop === '__proto__') return true;
      const source = latest(state);
      if (hasOwn(source, prop) && Object.is(source[prop], value)) return true;
      markChanged(state);
      state.copy[prop] = value;
      state.children.delete(prop);
      return true;
    },
    deleteProperty(_target, prop) {
      if (!hasOwn(latest(state), prop)) return true;
      markChanged(state);
      delete state.copy[prop];
      state.children.delete(prop);
      return true;
    },
    has(_target, prop) {
      return prop in latest(state);
    },
    ownKeys() {
      return Reflect.ownKeys(latest(state));
    },
    getOwnPropertyDescriptor(_target, prop) {
      const source = latest(state);
      const descriptor = Reflect.getOwnPropertyDescriptor(source, prop);
      if (!descriptor) return undefined;
      if (Array.isArray(source) && prop === 'length') return descriptor;
      return { ...descriptor, configurable: true };
    },
    defineProperty(_target, prop, descriptor) {
      markChanged(state);
      Object.defineProperty(state.copy, prop, { ...descriptor, configurable: true });
      return true;
    },
    getPrototypeOf() {
      return Object.getPrototypeOf(state.base);
    },
    setPrototypeOf() {
      return false;
    },
  });

  return state;
}

/** Replace drafts inside a value created during the recipe. */
function finalizeValue(value: any, seen: Set<object>): any {
  const draft = getDraftState(value);
  if (draft) return finalizeDraft(draft, seen);
  if (!isDraftable(value) || seen.has(value)) return value;
  seen.add(value);
  for (const key of Object.keys(value)) {
    const item = (value as any)[key];
    const finalized = finalizeValue(item, seen);
    if (finalized !== item) (value as any)[key] = finalized;
  }
  return value;
}

/** Turn a draft into its final value (the base itself if untouched). */
function finalizeDraft(state: DraftState, seen: Set<object>): any {
  if (state.finalized) return state.result;
  state.finalized = true;
  if (state.copy === null) {
    state.result = state.base;
    return state.result;
  }
  const copy = state.copy;
  state.result = copy;
  for (const key of Object.keys(copy)) {
    const value = copy[key];
    const child = state.children.get(key);
    if (child && value === child.base) {
      copy[key] = finalizeDraft(child, seen);
    } else if (value !== state.base[key]) {
      copy[key] = finalizeValue(value, seen);
    }
  }
  return copy;
}

/**
 * Produce a new state by applying mutations to a draft.
 *
 * Copy-on-write: only the objects and arrays on the path of a change are
 * copied, untouched branches keep their identity, and `base` is never
 * mutated. If the recipe returns an object, that object is the result.
 *
 * @param base - The base state
 * @param recipe - The mutation function
 * @returns The new state
 *
 * @example
 * ```typescript
 * import { produce } from '@oxog/state';
 *
 * const state = { users: [{ name: 'John', age: 30 }] };
 * const newState = produce(state, (draft) => {
 *   draft.users[0].age = 31;
 * });
 * // state is unchanged; newState.users[0].age === 31
 * ```
 */
export function produce<T>(base: T, recipe: (draft: T) => T | Partial<T> | void): T {
  if (!isDraftable(base)) {
    const result = recipe(base);
    return (result === undefined ? base : result) as T;
  }

  const root = createDraft(base, null);
  const result = recipe(root.proxy as T);
  if (result !== null && typeof result === 'object' && result !== root.proxy) {
    return finalizeValue(result, new Set()) as T;
  }
  return finalizeDraft(root, new Set()) as T;
}

/**
 * Create an immer plugin.
 *
 * With the plugin installed, `setState` accepts a recipe that mutates a
 * draft. Regular updaters that return a partial state keep working.
 *
 * @returns An immer plugin
 *
 * @example
 * ```typescript
 * import { createStore, immer } from '@oxog/state';
 *
 * const store = createStore({
 *   items: [{ id: 1, name: 'Item 1' }]
 * }).use(immer());
 *
 * // Now setState can accept a mutable recipe function
 * store.setState((draft) => {
 *   draft.items[0].name = 'Updated Item';
 *   draft.items.push({ id: 2, name: 'Item 2' });
 * });
 * ```
 */
export function immer<TState>(): Plugin<TState> {
  return {
    name: 'immer',
    version: '1.0.0',
    install(store: Store<TState>) {
      // Wrap setState to support recipe functions
      const originalSetState = store.setState.bind(store);

      store.setState = (update: any) => {
        if (typeof update === 'function') {
          const current = store.getState();
          const next = produce(current, update);
          if (next === current) return;
          originalSetState(next);
        } else {
          originalSetState(update);
        }
      };
    },
  };
}
