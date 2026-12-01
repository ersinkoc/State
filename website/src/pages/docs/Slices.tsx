import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const basicSliceCode = `import { createSlice, combineSlices } from '@oxog/state';

// A slice creator receives set and get and returns state values and actions
const userSlice = createSlice('user', (set) => ({
  name: '',
  email: '',
  isLoggedIn: false,
  login: (name: string, email: string) => set({ name, email, isLoggedIn: true }),
  logout: () => set({ name: '', email: '', isLoggedIn: false }),
}));

const settingsSlice = createSlice('settings', (set, get) => ({
  theme: 'light' as 'light' | 'dark',
  notifications: true,
  toggleTheme: () => set({ theme: get().theme === 'light' ? 'dark' : 'light' }),
  toggleNotifications: () => set({ notifications: !get().notifications }),
}));

// Combine slices into one store. State keys share one flat object;
// actions become methods of the store and are on the state too.
export const store = combineSlices(userSlice, settingsSlice);

store.login('John', 'john@example.com');
store.toggleTheme();
const { name, theme } = store.getState();
console.log(name, theme); // 'John' 'dark'
store.getState().logout(); // same as store.logout()`;

const accessingSlicesCode = `import { useStore } from '@oxog/state';
import { store } from './store';

function UserProfile() {
  // Read slice state with selectors
  const name = useStore(store, (s) => s.name);
  const isLoggedIn = useStore(store, (s) => s.isLoggedIn);

  // Slice actions are methods of the store (and on getState())
  if (!isLoggedIn) {
    return <button onClick={() => store.login('John', 'john@example.com')}>Login</button>;
  }

  return (
    <div>
      <p>Welcome, {name}!</p>
      <button onClick={() => store.logout()}>Logout</button>
    </div>
  );
}

function SettingsPanel() {
  const theme = useStore(store, (s) => s.theme);

  return (
    <button onClick={() => store.toggleTheme()}>
      Current theme: {theme}
    </button>
  );
}`;

const sliceWithComputedCode = `import { createSlice, combineSlices, computed } from '@oxog/state';

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

const cartSlice = createSlice('cart', (set, get) => ({
  items: [] as CartItem[],

  addItem: (item: { id: string; name: string; price: number }) => {
    const items: CartItem[] = get().items;
    const existing = items.find((i) => i.id === item.id);
    set({
      items: existing
        ? items.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i))
        : [...items, { ...item, quantity: 1 }],
    });
  },
  removeItem: (id: string) => set({ items: get().items.filter((i: CartItem) => i.id !== id) }),
  clearCart: () => set({ items: [] }),
}));

const store = combineSlices(cartSlice);

// Derived values live outside the slice, built with computed()
const totalItems = computed(store, (s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
const totalPrice = computed(store, (s) =>
  s.items.reduce((sum, i) => sum + i.price * i.quantity, 0)
);

store.addItem({ id: 'a', name: 'Apple', price: 2 });
store.addItem({ id: 'a', name: 'Apple', price: 2 });
console.log(totalItems(), totalPrice()); // 2 4`;

const sliceTypesCode = `import { createSlice, combineSlices, createNamespacedSlice, extendStore, resetSlices, createStore } from '@oxog/state';

const counterSlice = createSlice('counter', (set, get) => ({
  count: 0,
  increment: () => set({ count: get().count + 1 }),
}));

// createNamespacedSlice keeps the slice state under state[namespace]
const settingsSlice = createNamespacedSlice('settings', (set, get) => ({
  theme: 'light',
  setTheme: (theme: string) => set({ theme }),
}));

const store = combineSlices(counterSlice, settingsSlice);
store.increment();
store.setTheme('dark');
console.log(store.getState()); // { count: 1, settings: { theme: 'dark' } }

// resetSlices resets only the named slices
resetSlices(store, 'counter');
console.log(store.getState()); // { count: 0, settings: { theme: 'dark' } }

// extendStore adds slices to an existing store
const base = createStore({ ready: true });
const extended = extendStore(
  base,
  createSlice('todos', (set, get) => ({
    todos: [] as string[],
    addTodo: (text: string) => set({ todos: [...get().todos, text] }),
  }))
);
extended.addTodo('Write docs');
console.log(extended.getState()); // { ready: true, todos: ['Write docs'] }`;

export function Slices() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold">Slices</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Organize your store into modular, reusable slices
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">What are Slices?</h2>
          <p className="text-muted-foreground mb-4">
            Slices are a way to organize your state into logical, isolated modules.
            Each slice manages its own piece of state and actions, making your code
            more maintainable and reusable.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Creating Slices</h2>
          <p className="text-muted-foreground mb-4">
            Use <code>createSlice(name, (set, get) =&gt; slice)</code> to define a named slice and{' '}
            <code>combineSlices</code> to build a store from slices:
          </p>
          <CodeBlock code={basicSliceCode} language="typescript" filename="slices.ts" />

          <h2 className="text-2xl font-semibold mb-4">Using Slices in Components</h2>
          <p className="text-muted-foreground mb-4">
            Slice state is part of the store state; slice actions are methods of the store:
          </p>
          <CodeBlock code={accessingSlicesCode} language="typescript" filename="components.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Slices with Computed Values</h2>
          <p className="text-muted-foreground mb-4">
            Derive values from a slice-based store with <code>computed</code>:
          </p>
          <CodeBlock code={sliceWithComputedCode} language="typescript" filename="cart-slice.ts" />

          <h2 className="text-2xl font-semibold mb-4">Namespaces, Reset and Extending</h2>
          <p className="text-muted-foreground mb-4">
            Keep a slice under its own key, reset individual slices, or add slices to an existing store:
          </p>
          <CodeBlock code={sliceTypesCode} language="typescript" filename="types.ts" />

          <h2 className="text-2xl font-semibold mb-4">Best Practices</h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-2">
            <li><strong>One slice per domain</strong>: Keep related state together</li>
            <li><strong>Call actions on the store</strong>: <code>store.login()</code> (they are also on the state: <code>useStore(store, (s) =&gt; s.login)</code>)</li>
            <li><strong>Use computed for derived values</strong>: Avoid duplicating state</li>
            <li><strong>Keep slices focused</strong>: Small, single-purpose slices are easier to test</li>
          </ul>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/docs/react-integration"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            React Integration
          </Link>
          <Link
            to="/docs/computed"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            Computed Values
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
