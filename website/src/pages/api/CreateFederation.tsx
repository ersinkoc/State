import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const signatureCode = `function createFederation<Stores extends Record<string, Store<any>>>(
  stores: Stores,
  options?: { name?: string; debug?: boolean }
): Federation<Stores>

interface Federation<Stores> {
  readonly stores: Stores;
  getState(): FederatedState<Stores>;
  subscribe(
    listener: (state: FederatedState<Stores>, prevState: FederatedState<Stores>, changedStore: keyof Stores) => void
  ): () => void;
  subscribeStore<K extends keyof Stores>(
    name: K,
    listener: (state: StoreState<Stores[K]>, prevState: StoreState<Stores[K]>) => void
  ): () => void;
  getStore<K extends keyof Stores>(name: K): Stores[K];
  transaction(fn: (stores: Stores) => void): void;
  transactionAsync(fn: (stores: Stores) => Promise<void>): Promise<void>;
  destroy(): void;
}`;

const basicUsageCode = `import { createStore, createFederation } from '@oxog/state';

// Create independent stores
export const userStore = createStore(
  { name: 'John', email: 'john@example.com' },
  { updateName: (_state, name: string) => ({ name }) }
);

export const cartStore = createStore(
  { items: [] as Array<{ id: string; qty: number }> },
  {
    addItem: (state, id: string) => ({
      items: [...state.items, { id, qty: 1 }],
    }),
  }
);

export const settingsStore = createStore({
  theme: 'light' as 'light' | 'dark',
  language: 'en',
});

// Create federation
export const federation = createFederation({
  user: userStore,
  cart: cartStore,
  settings: settingsStore,
});`;

const accessingStateCode = `import { federation } from './federation';

// Get complete federated state (a new object on each call)
const state = federation.getState();
console.log(state.user.name);       // 'John'
console.log(state.cart.items);      // []
console.log(state.settings.theme);  // 'light'

// Subscribe to all changes
const unsubscribe = federation.subscribe((state, prevState, changedStore) => {
  console.log(\`\${String(changedStore)} changed\`);
});

// Subscribe to one member store
const unsubUser = federation.subscribeStore('user', (userState) => {
  console.log('User changed:', userState.name);
});

// Access individual stores directly
federation.stores.user.setState({ name: 'Jane' });
federation.stores.cart.addItem('product-1');

unsubscribe();
unsubUser();`;

const reactUsageCode = `import { useStore } from '@oxog/state';
import { federation } from './federation';

// No federation-specific hooks: subscribe to the member stores
function UserProfile() {
  const name = useStore(federation.stores.user, (s) => s.name);
  return <h1>{name}</h1>;
}

function CartCount() {
  const itemCount = useStore(federation.stores.cart, (s) => s.items.length);
  return <span>{itemCount} items</span>;
}`;

const typesCode = `import type { FederatedState } from '@oxog/state';
import { federation } from './federation';

type AppState = FederatedState<typeof federation.stores>;
// { user: {...user state}; cart: {...cart state}; settings: {...settings state} }

function describe(state: AppState) {
  return \`\${state.user.name}: \${state.cart.items.length} items, \${state.settings.theme} theme\`;
}

console.log(describe(federation.getState())); // 'John: 0 items, light theme'`;

const crossStoreCode = `import { federation, userStore, cartStore } from './federation';

// Stores can react to each other via subscriptions
cartStore.subscribe(
  (state) => state.items.length,
  (count) => console.log(\`cart has \${count} items\`)
);

// Update several stores together: federation listeners are notified once,
// and all stores are restored to their previous state if the function throws
federation.transaction(({ user, cart }) => {
  user.setState({ name: 'Guest' });
  cart.setState({ items: [] });
});

try {
  federation.transaction(({ user }) => {
    user.setState({ name: 'Temporary' });
    throw new Error('validation failed');
  });
} catch {
  console.log(userStore.getState().name); // 'Guest' (rolled back)
}`;

export function CreateFederation() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold font-mono">createFederation</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Combine multiple independent stores into a unified interface
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Signature</h2>
          <CodeBlock code={signatureCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4">Description</h2>
          <p className="text-muted-foreground mb-4">
            <code>createFederation</code> combines multiple independent stores into
            a single interface while keeping them decoupled. Each store keeps its own state and
            can be updated independently; the federation reads all of them and notifies its
            listeners when any member changes.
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
                <td className="py-2 pr-4"><code>stores</code></td>
                <td className="py-2 pr-4"><code>Record&lt;string, Store&gt;</code></td>
                <td className="py-2">Object mapping names to stores</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>options</code></td>
                <td className="py-2 pr-4"><code>{'{ name?, debug? }'}</code></td>
                <td className="py-2">Optional name and transaction logging</td>
              </tr>
            </tbody>
          </table>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="federation.ts" />

          <h2 className="text-2xl font-semibold mb-4">Accessing State</h2>
          <CodeBlock code={accessingStateCode} language="typescript" filename="access.ts" />

          <h2 className="text-2xl font-semibold mb-4">React Integration</h2>
          <CodeBlock code={reactUsageCode} language="typescript" filename="components.tsx" />

          <h2 className="text-2xl font-semibold mb-4">TypeScript</h2>
          <CodeBlock code={typesCode} language="typescript" filename="types.ts" />

          <h2 className="text-2xl font-semibold mb-4">Cross-Store Communication and Transactions</h2>
          <p className="text-muted-foreground mb-4">
            Stores in a federation can still react to each other, and <code>transaction</code>{' '}
            groups updates. Subscribers of the individual stores are still notified for every update
            inside a transaction; only federation listeners are batched:
          </p>
          <CodeBlock code={crossStoreCode} language="typescript" filename="cross-store.ts" />

          <h2 className="text-2xl font-semibold mb-4">Federation Methods</h2>
          <table className="w-full text-left border-collapse mb-8">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-4">Method</th>
                <th className="py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>getState()</code></td>
                <td className="py-2">Get combined state from all stores</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>subscribe(listener)</code></td>
                <td className="py-2">Subscribe to any state change</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>subscribeStore(key, listener)</code></td>
                <td className="py-2">Subscribe to specific store changes</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>getStore(name)</code> / <code>stores</code></td>
                <td className="py-2">Direct access to individual stores</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>transaction(fn)</code></td>
                <td className="py-2">Synchronous multi-store update; one federation notification; rollback on error</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>transactionAsync(fn)</code></td>
                <td className="py-2">
                  Same for an async function. Not isolated from another pending{' '}
                  <code>transactionAsync()</code>: a second call joins the pending one, whose
                  rollback then undoes both. Await each one before starting the next (a one-time{' '}
                  <code>console.warn</code> reports overlaps outside production).
                </td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>destroy()</code></td>
                <td className="py-2">Unsubscribe from all member stores</td>
              </tr>
            </tbody>
          </table>

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">When to Use Federation</h4>
            <ul className="list-disc list-inside text-muted-foreground">
              <li><strong>Large applications</strong> - Keep domain logic separated</li>
              <li><strong>Team collaboration</strong> - Different teams own different stores</li>
              <li><strong>Cross-store updates</strong> - Group updates with <code>transaction()</code></li>
              <li><strong>Testing</strong> - Test stores independently or together</li>
            </ul>
          </div>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/api/computed"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            computed
          </Link>
          <div />
        </div>
      </div>
    </div>
  );
}
