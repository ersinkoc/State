/**
 * Selector plugin - Computed/derived values.
 *
 * Define computed values that automatically update when dependencies change.
 *
 * @example
 * ```typescript
 * import { createStore, selector } from '@oxog/state';
 *
 * const store = createStore({
 *   items: [] as { status: string }[],
 *   filter: 'all',
 *   filteredItems: [] as { status: string }[],
 *   itemCount: 0,
 * })
 * .use(selector({
 *   selectors: {
 *     // Computed: filtered items
 *     filteredItems: (state) =>
 *       state.filter === 'all' ? state.items : state.items.filter((item) => item.status === state.filter),
 *     // Computed: item count
 *     itemCount: (state) => state.items.length,
 *   },
 * }));
 *
 * // Access computed values
 * const state = store.getState();
 * console.log(state.filteredItems); // Computed value
 * ```
 */

import type { Plugin, Store } from '../types.js';
import type { SelectorOptions } from './types.js';

/**
 * Create a selector plugin for computed values.
 *
 * @param options - Plugin options with selectors
 * @returns A selector plugin
 *
 * @example
 * ```typescript
 * import { selector } from '@oxog/state';
 *
 * const store = createStore({
 *   items: [{ price: 10 }, { price: 20 }],
 *   taxRate: 0.1,
 * })
 * .use(selector({
 *   // Computed total
 *   total: (state) =>
 *     state.items.reduce((sum: number, item: any) => sum + item.price, 0),
 *
 *   // Computed total with tax
 *   totalWithTax: (state) => {
 *     const total = state.items.reduce((sum: number, item: any) => sum + item.price, 0);
 *     return total * (1 + state.taxRate);
 *   },
 * }));
 * ```
 */
export function selector<TState>(options: SelectorOptions<TState>): Plugin<TState> {
  const { selectors } = options;

  return {
    name: 'selector',
    version: '1.0.0',
    install(store: Store<TState>) {
      // Save original getState before overriding
      const originalGetState = store.getState.bind(store);

      // One snapshot per state: a new state gets a new snapshot (so
      // useSyncExternalStore and equality checks see the change), the same
      // state returns the same snapshot.
      let lastState: TState | undefined;
      let lastSnapshot: TState | undefined;

      const createSnapshot = (state: TState): TState => {
        if (state === null || typeof state !== 'object') return state;
        const cache = new Map<PropertyKey, unknown>();
        return new Proxy(state as unknown as object, {
          get(target, prop, receiver) {
            const selectorFn = Object.prototype.hasOwnProperty.call(selectors, prop)
              ? selectors[prop as keyof TState]
              : undefined;
            if (selectorFn) {
              if (!cache.has(prop)) {
                cache.set(prop, selectorFn(state));
              }
              return cache.get(prop);
            }
            return Reflect.get(target, prop, receiver);
          },
          getOwnPropertyDescriptor(target, prop) {
            const descriptor = Reflect.getOwnPropertyDescriptor(target, prop);
            const selectorFn = Object.prototype.hasOwnProperty.call(selectors, prop)
              ? selectors[prop as keyof TState]
              : undefined;
            if (descriptor && selectorFn && 'value' in descriptor && descriptor.configurable) {
              if (!cache.has(prop)) {
                cache.set(prop, selectorFn(state));
              }
              return { ...descriptor, value: cache.get(prop) };
            }
            return descriptor;
          },
        }) as TState;
      };

      // Override getState to return the computed snapshot
      store.getState = () => {
        const state = originalGetState();
        if (state !== lastState || lastSnapshot === undefined) {
          lastState = state;
          lastSnapshot = createSnapshot(state);
        }
        return lastSnapshot;
      };
    },
  };
}
