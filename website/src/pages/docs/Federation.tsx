import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const basicFederationCode = `import { createStore, createFederation } from '@oxog/state';

// Create independent stores
export const userStore = createStore(
  { name: 'John', email: 'john@example.com' },
  { updateName: (_state, name: string) => ({ name }) }
);

export const cartStore = createStore(
  { items: [] as Array<{ id: string; quantity: number }> },
  {
    addItem: (state, id: string) => ({
      items: [...state.items, { id, quantity: 1 }],
    }),
  }
);

export const settingsStore = createStore({
  theme: 'light' as 'light' | 'dark',
  language: 'en',
});

// Federate stores into a single interface
export const federation = createFederation({
  user: userStore,
  cart: cartStore,
  settings: settingsStore,
});`;

const federationAccessCode = `import { federation } from './federation';

// Access federated state
const state = federation.getState();
console.log(state.user.name);      // 'John'
console.log(state.cart.items);     // []
console.log(state.settings.theme); // 'light'

// Subscribe to all changes
federation.subscribe((state, prevState, changedStore) => {
  console.log(\`\${String(changedStore)} changed\`);
});

// Subscribe to one member store
federation.subscribeStore('user', (userState) => {
  console.log('User changed:', userState.name);
});

// Access individual stores
federation.stores.user.setState({ name: 'Jane' }); // logs: user changed, User changed: Jane
federation.getStore('cart').addItem('product-1');   // logs: cart changed

// Update several stores; federation listeners are notified once,
// and the stores are restored if the function throws
federation.transaction(({ user, cart }) => {
  user.setState({ name: 'Guest' });
  cart.setState({ items: [] });
});`;

const federationReactCode = `import { useStore } from '@oxog/state';
import { federation } from './federation';

// There are no federation-specific hooks: use useStore with the member stores
function UserProfile() {
  const name = useStore(federation.stores.user, (s) => s.name);

  return (
    <div>
      <h1>{name}</h1>
      <button onClick={() => federation.stores.user.updateName('New Name')}>
        Update Name
      </button>
    </div>
  );
}

function CartSummary() {
  const itemCount = useStore(federation.stores.cart, (s) => s.items.length);

  return <span>Items in cart: {itemCount}</span>;
}`;

const federationCrossStoreCode = `import { createStore, createFederation, createFederatedComputed, waitForFederated } from '@oxog/state';

const authStore = createStore({
  isLoggedIn: false,
  userId: null as string | null,
});

const dataStore = createStore({
  userData: null as { name: string } | null,
  loading: false,
});

const federation = createFederation({
  auth: authStore,
  data: dataStore,
});

// Derived value across stores
const ready = createFederatedComputed(
  federation,
  (state) => state.auth.isLoggedIn && state.data.userData !== null
);
ready.subscribe((value) => console.log('ready:', value));

// Cross-store reaction: fetch user data when logged in
authStore.subscribe(
  (state) => state.isLoggedIn,
  async (isLoggedIn) => {
    if (!isLoggedIn) {
      dataStore.setState({ userData: null });
      return;
    }
    dataStore.setState({ loading: true });
    const userData = await fetchUser(authStore.getState().userId!);
    dataStore.setState({ userData, loading: false });
  }
);

authStore.setState({ isLoggedIn: true, userId: '42' });

// Wait until a condition across stores holds (rejects after the timeout)
await waitForFederated(federation, (s) => s.data.userData !== null, 5000);`;

const federationTypesCode = `import type { FederatedState, StoreState } from '@oxog/state';
import { federation, userStore } from './federation';

// State type of one store
type UserState = StoreState<typeof userStore>;

// State type of the whole federation
type AppState = FederatedState<typeof federation.stores>;

const snapshot: AppState = federation.getState();
const user: UserState = snapshot.user;`;

export function Federation() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold">Store Federation</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Combine multiple stores into a unified interface
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">What is Store Federation?</h2>
          <p className="text-muted-foreground mb-4">
            Store federation allows you to combine multiple independent stores into
            a single unified interface. This is useful for large applications where
            you want to keep stores modular but need a way to access them together.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Creating a Federation</h2>
          <p className="text-muted-foreground mb-4">
            Use <code>createFederation</code> to combine stores:
          </p>
          <CodeBlock code={basicFederationCode} language="typescript" filename="federation.ts" />

          <h2 className="text-2xl font-semibold mb-4">Accessing Federated State</h2>
          <p className="text-muted-foreground mb-4">
            Access state and subscribe to changes across all federated stores:
          </p>
          <CodeBlock code={federationAccessCode} language="typescript" filename="access.ts" />

          <h2 className="text-2xl font-semibold mb-4">React Integration</h2>
          <p className="text-muted-foreground mb-4">
            Use <code>useStore</code> with the member stores:
          </p>
          <CodeBlock code={federationReactCode} language="typescript" filename="components.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Cross-Store Effects</h2>
          <p className="text-muted-foreground mb-4">
            Stores in a federation remain independent but can react to each other's changes.{' '}
            <code>createFederatedComputed</code>, <code>createFederatedSelector</code> and{' '}
            <code>waitForFederated</code> work across stores:
          </p>
          <CodeBlock code={federationCrossStoreCode} language="typescript" filename="effects.ts" />

          <h2 className="text-2xl font-semibold mb-4">TypeScript Support</h2>
          <p className="text-muted-foreground mb-4">
            The exported <code>StoreState</code> and <code>FederatedState</code> types describe the state:
          </p>
          <CodeBlock code={federationTypesCode} language="typescript" filename="types.ts" />

          <h2 className="text-2xl font-semibold mb-4">When to Use Federation</h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-2">
            <li><strong>Large applications</strong>: Keep domain logic separated</li>
            <li><strong>Team collaboration</strong>: Different teams can own different stores</li>
            <li><strong>Cross-store updates</strong>: <code>transaction()</code> / <code>transactionAsync()</code> notify federation listeners once and restore the stores on error</li>
            <li><strong>Testing</strong>: Test stores independently or together</li>
          </ul>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/docs/computed"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Computed Values
          </Link>
          <Link
            to="/docs/plugins"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            Plugins
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
