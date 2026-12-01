import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const signatureCode = `function createSlice<TState = any, TSlice extends Partial<TState> = Partial<TState>>(
  name: string,
  creator: (set: SetSlice<TState>, get: GetSlice<TState>, store: Store<TState>) => TSlice
): SliceDefinition<TState, TSlice>

type SetSlice<TState> = (partial: Partial<TState> | ((state: TState) => Partial<TState>)) => void;
type GetSlice<TState> = () => TState;

interface SliceDefinition<TState, TSlice> {
  name: string;
  creator: SliceCreator<TState, TSlice>;
}`;

const basicUsageCode = `import { createSlice, combineSlices } from '@oxog/state';

const userSlice = createSlice('user', (set) => ({
  name: '',
  email: '',
  isLoggedIn: false,
  login: (name: string, email: string) => set({ name, email, isLoggedIn: true }),
  logout: () => set({ name: '', email: '', isLoggedIn: false }),
}));

export const store = combineSlices(userSlice);

store.login('John', 'john@example.com');
console.log(store.getState().name); // 'John'`;

const multipleSlicesCode = `import { createSlice, combineSlices, resetSlices } from '@oxog/state';

const userSlice = createSlice('user', (set) => ({
  name: '',
  setName: (name: string) => set({ name }),
}));

const cartSlice = createSlice('cart', (set, get) => ({
  items: [] as Array<{ id: string; qty: number }>,
  addItem: (id: string) => set({ items: [...get().items, { id, qty: 1 }] }),
}));

const settingsSlice = createSlice('settings', (set, get) => ({
  theme: 'light' as 'light' | 'dark',
  toggleTheme: () => set({ theme: get().theme === 'light' ? 'dark' : 'light' }),
}));

// Combine all slices: one flat state object, actions on the store
const store = combineSlices(userSlice, cartSlice, settingsSlice);

store.setName('Ada');
store.addItem('book');
store.toggleTheme();

const { name, items, theme } = store.getState();
console.log(name, items.length, theme); // Ada 1 dark

// Reset only the cart slice
resetSlices(store, 'cart');
console.log(store.getState().items); // []`;

const withReactCode = `import { useStore } from '@oxog/state';
import { store } from './store';

function UserProfile() {
  const name = useStore(store, (s) => s.name);
  const isLoggedIn = useStore(store, (s) => s.isLoggedIn);

  if (!isLoggedIn) {
    return (
      <button onClick={() => store.login('John', 'john@example.com')}>
        Login
      </button>
    );
  }

  return (
    <div>
      <p>Welcome, {name}!</p>
      <button onClick={() => store.logout()}>Logout</button>
    </div>
  );
}`;

const typesCode = `// Build a store from slices
function combineSlices(...slices: SliceDefinition[]): Store<CombinedState> & CombinedState;

// Keep a slice's state under state[namespace]; its actions stay on the store
function createNamespacedSlice(
  namespace: string,
  creator: (set: (partial) => void, get: () => TSlice) => TSlice
): SliceDefinition;

// Add slices to an existing store (returns the same store object)
function extendStore(store: Store<TState>, ...slices: SliceDefinition[]): Store<...> & CombinedState;

// Reset the state of the named slices (stores built with combineSlices / extendStore)
function resetSlices(store: Store<TState>, ...sliceNames: string[]): void;`;

export function CreateSlice() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold font-mono">createSlice</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Define modular pieces of state and actions to combine into one store
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Signature</h2>
          <CodeBlock code={signatureCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4">Description</h2>
          <p className="text-muted-foreground mb-4">
            <code>createSlice</code> returns a slice definition: a name plus a creator function.
            The creator receives <code>set</code> and <code>get</code> (for the whole store state)
            and returns the slice's initial values and its action functions.{' '}
            <code>combineSlices</code> runs the creators, puts every value into one flat state
            object and attaches every function as a method of the returned store.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Parameters</h2>
          <table className="w-full text-left border-collapse mb-8">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-4">Parameter</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>name</code></td>
                <td className="py-2 pr-4"><code>string</code></td>
                <td className="py-2">Slice name, used by <code>resetSlices</code></td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>creator</code></td>
                <td className="py-2 pr-4"><code>(set, get, store) =&gt; object</code></td>
                <td className="py-2">Returns the slice's state values and action functions</td>
              </tr>
            </tbody>
          </table>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="slice.ts" />

          <h2 className="text-2xl font-semibold mb-4">Multiple Slices</h2>
          <p className="text-muted-foreground mb-4">
            Combine multiple slices into a single store:
          </p>
          <CodeBlock code={multipleSlicesCode} language="typescript" filename="store.ts" />

          <h2 className="text-2xl font-semibold mb-4">React Integration</h2>
          <CodeBlock code={withReactCode} language="typescript" filename="UserProfile.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Related Functions</h2>
          <p className="text-muted-foreground mb-4">
            Simplified signatures of the other slice helpers:
          </p>
          <CodeBlock code={typesCode} language="typescript" filename="slices.d.ts" />

          <h2 className="text-2xl font-semibold mb-4">Returns</h2>
          <p className="text-muted-foreground mb-4">
            Returns a <code>SliceDefinition</code> (<code>{'{ name, creator }'}</code>). Pass it to{' '}
            <code>combineSlices</code> or <code>extendStore</code>. Slice actions are methods of the
            store (<code>store.login()</code>) and, since v1.3.1, also part of the state
            (<code>store.getState().login()</code>), like the actions of <code>createStore</code>.
          </p>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/api/reset"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            reset
          </Link>
          <Link
            to="/api/computed"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            computed
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
