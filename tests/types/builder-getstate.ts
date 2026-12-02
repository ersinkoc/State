/**
 * Actions added with the fluent `.action()` builder are typed on `getState()`
 * (as the README says), like separate and inline actions.
 */
import { createStore } from '../../src/index';
const api = createStore({ count: 0 })
  .action('add', (s, n: number) => ({ count: s.count + n }))
  .action('reset', () => ({ count: 0 }));
api.add(1);
api.reset();
api.getState().add(2);
api.getState().reset();
const n: number = api.getState().count;
api.subscribe((state) => {
  const c: number = state.count;
  void c;
});
api.setState({ count: 3 });
// @ts-expect-error unknown action
api.getState().nope();
void n;

// Selecting a builder action in React is typed too
import { useStore } from '../../src/react';
export function useAdd(): (n: number) => unknown {
  return useStore(api, (s) => s.add);
}

// Builder actions chained onto a store with separate actions keep both
const both = createStore({ count: 0 }, { inc: (s) => ({ count: s.count + 1 }) }).action(
  'dec',
  (s) => ({ count: s.count - 1 })
);
both.inc();
both.dec();
both.getState().inc();
both.getState().dec();
