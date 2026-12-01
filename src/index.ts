/**
 * @oxog/state - Zero-dependency reactive state management for any framework
 *
 * @packageDocumentation
 *
 * @example
 * ```typescript
 * import { createStore, useStore } from '@oxog/state';
 *
 * // Create a store
 * const store = createStore({
 *   count: 0,
 *   user: null,
 *   increment: (state) => ({ count: state.count + 1 }),
 * });
 *
 * // Use in React
 * function Counter() {
 *   const count = useStore(store, (s) => s.count);
 *   const increment = useStore(store, (s) => s.increment);
 *   return <button onClick={increment}>{count}</button>;
 * }
 *
 * // Use in vanilla JS
 * store.subscribe((state) => console.log(state.count));
 * ```
 *
 * The main entry imports `react` for the hooks. Projects without React
 * import from `@oxog/state/vanilla` instead (same API, no hooks).
 *
 * @module @oxog/state
 */

// Everything except the React hooks (also available as '@oxog/state/vanilla',
// which does not import react)
export * from './vanilla.js';

// React
export {
  useStore,
  useCreateStore,
  useAction,
  useShallow,
  useStoreActions,
  useStoreSelector,
  useTransientSubscribe,
  useSetState,
} from './react.js';
