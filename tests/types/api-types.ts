import { createFederation, createStore, useStore, type Store } from '../../src/index.js';

const b = createStore(
  { items: [] as string[], loading: false },
  {
    add: (state, item: string) => ({ items: [...state.items, item] }),
    load: async () => ({ loading: true }),
  }
);
b.add('x');
b.getState().add('y');
const n: number = b.getState().items.length;

const a = createStore({
  count: 0,
  $increment: (state: { count: number }) => ({ count: state.count + 1 }),
  $by: (state: { count: number }, k: number) => ({ count: state.count + k }),
});
a.increment();
a.by(2);
a.getState().by(3);
const c: number = a.getState().count;
// @ts-expect-error $ key removed
a.getState().$increment;

interface State {
  count: number;
  user: { name: string } | null;
}
const s1 = createStore<State>({ count: 0, user: null });
const asStore: Store<State> = s1;
s1.setState({ count: 1 });
const f = createStore({ count: 0 })
  .action('inc', (s) => ({ count: s.count + 1 }))
  .action('add', (s, k: number) => ({ count: s.count + k }));
f.inc();
f.add(2);
const sel = useStore(b, (s) => s.items);
export { n, c, asStore, sel };

// Wrong argument types are rejected
// @ts-expect-error add expects a string
b.add(1);
// @ts-expect-error unknown action
a.missing();

// Plain interfaces are accepted everywhere
interface Profile {
  name: string;
  tags: string[];
}
const profile = createStore<Profile>({ name: '', tags: [] });
profile.merge({ tags: ['a'] });
profile.subscribe(
  (s) => s.name,
  (name) => name.toUpperCase()
);

// Explicit state and action interfaces (llms.txt TypeScript example)
interface User2 {
  id: number;
}
interface CounterState {
  count: number;
  user: User2 | null;
}
interface CounterActions {
  increment: (state: CounterState) => Partial<CounterState>;
  setUser: (state: CounterState, user: User2) => Partial<CounterState>;
}
const typed = createStore<CounterState, CounterActions>(
  { count: 0, user: null },
  {
    increment: (s) => ({ count: s.count + 1 }),
    setUser: (_s, user) => ({ user }),
  }
);
typed.setUser({ id: 1 });
typed.getState().increment();

// Stores created inline in createFederation() keep their state and action types
// (the expected `Store` type used to be inferred as the actions, typing getState() as never).
const inlineFederation = createFederation({
  user: createStore({ name: 'John' }),
  cart: createStore(
    { items: [] as string[] },
    { add: (state, item: string) => ({ items: [...state.items, item] }) }
  ),
  flag: createStore({ on: false }).action('toggle', (s) => ({ on: !s.on })),
});
const inlineState = inlineFederation.getState();
const inlineName: string = inlineState.user.name;
const inlineItems: string[] = inlineState.cart.items;
const inlineOn: boolean = inlineState.flag.on;
inlineFederation.getStore('cart').add('x');
inlineFederation.getStore('flag').toggle();
// @ts-expect-error unknown member
void inlineState.user.nope;
export { inlineName, inlineItems, inlineOn };
