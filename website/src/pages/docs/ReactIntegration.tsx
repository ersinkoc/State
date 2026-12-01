import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const basicHookCode = `import { createStore, useStore } from '@oxog/state';

const store = createStore(
  { count: 0 },
  { increment: (state) => ({ count: state.count + 1 }) }
);

function Counter() {
  const count = useStore(store, (s) => s.count);
  const increment = useStore(store, (s) => s.increment);

  return (
    <button onClick={() => increment()}>
      Count: {count}
    </button>
  );
}`;

const multipleSelectorsCode = `import { createStore, useStore } from '@oxog/state';

const store = createStore({
  user: { name: 'John', age: 30 },
  posts: [] as Array<{ id: number; title: string }>,
});

function Profile() {
  // Multiple selectors - each useStore call creates its own subscription
  const name = useStore(store, (s) => s.user.name);
  const age = useStore(store, (s) => s.user.age);

  return (
    <div>
      <h1>{name}</h1>
      <p>Age: {age}</p>
    </div>
  );
}`;

const useCreateStoreCode = `import { useCreateStore, useStore } from '@oxog/state';

function Component() {
  // Store is created on first render and destroyed after unmount
  const store = useCreateStore({ count: 0 });

  const count = useStore(store, (s) => s.count);

  return (
    <button onClick={() => store.setState((s) => ({ count: s.count + 1 }))}>
      {count}
    </button>
  );
}`;

const useActionCode = `import { createStore, useStore, useAction } from '@oxog/state';

const store = createStore(
  { count: 0 },
  {
    increment: (state) => ({ count: state.count + 1 }),
    decrement: (state) => ({ count: state.count - 1 }),
  }
);

function Counter() {
  const count = useStore(store, (s) => s.count);
  const increment = useAction<{ count: number }, () => void>(store, 'increment');
  const decrement = useAction<{ count: number }, () => void>(store, 'decrement');

  return (
    <>
      <button onClick={() => decrement()}>-</button>
      <span>{count}</span>
      <button onClick={() => increment()}>+</button>
    </>
  );
}`;

const asyncComponentCode = `import { useEffect } from 'react';
import { createStore, useStore } from '@oxog/state';

interface User {
  id: string;
  name: string;
}

const store = createStore({
  user: null as User | null,
  loading: false,
  error: null as unknown,
});

const api = store.action('fetchUser', async (_state, id: string) => {
  store.setState({ loading: true });
  try {
    const res = await fetch(\`/api/users/\${id}\`);
    const user: User = await res.json();
    return { user, loading: false };
  } catch (error) {
    return { error, loading: false };
  }
});

function UserProfile({ userId }: { userId: string }) {
  const user = useStore(store, (s) => s.user);
  const loading = useStore(store, (s) => s.loading);

  useEffect(() => {
    api.fetchUser(userId);
  }, [userId]);

  if (loading) return <div>Loading...</div>;
  if (!user) return <div>No user</div>;

  return <div>{user.name}</div>;
}`;

// v1.2.0 New Hooks
const useShallowCode = `import { createStore, useStore, useShallow } from '@oxog/state';

const store = createStore({
  users: [{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob' }],
  filters: { active: true },
  unrelated: 0,
});

function UserList() {
  // useShallow returns the previous object while its values are shallowly equal,
  // so changing \`unrelated\` does not re-render this component.
  // (useStore's default equality is already shallow; useShallow also keeps the
  // reference stable when you pass a reference equality such as Object.is.)
  const { users, filters } = useStore(
    store,
    useShallow((s) => ({ users: s.users, filters: s.filters }))
  );

  return (
    <ul>
      {users.filter(() => filters.active).map((u) => (
        <li key={u.id}>{u.name}</li>
      ))}
    </ul>
  );
}`;

const useStoreSelectorCode = `import { createStore, useStoreSelector } from '@oxog/state';

const store = createStore({
  users: [{ id: 1, active: true }, { id: 2, active: false }],
  orders: [{ total: 100 }, { total: 200 }],
});

function Dashboard() {
  // Several named selectors in one subscription; re-renders only when a value changes
  const { userCount, activeUsers, totalRevenue } = useStoreSelector(store, {
    userCount: (s) => s.users.length,
    activeUsers: (s) => s.users.filter((u) => u.active).length,
    totalRevenue: (s) => s.orders.reduce((sum, o) => sum + o.total, 0),
  });

  return (
    <div>
      <p>Total Users: {userCount}</p>
      <p>Active Users: {activeUsers}</p>
      <p>Revenue: \${totalRevenue}</p>
    </div>
  );
}`;

const useStoreActionsCode = `import { createStore, useStore, useStoreActions } from '@oxog/state';

const store = createStore({
  count: 0,
  $increment: (state: { count: number }) => ({ count: state.count + 1 }),
  $decrement: (state: { count: number }) => ({ count: state.count - 1 }),
  $reset: () => ({ count: 0 }),
});

function Counter() {
  const count = useStore(store, (s) => s.count);

  // Get multiple actions at once with stable references
  const { increment, decrement, reset } = useStoreActions(
    store,
    'increment', 'decrement', 'reset'
  );

  return (
    <div>
      <button onClick={() => decrement()}>-</button>
      <span>{count}</span>
      <button onClick={() => increment()}>+</button>
      <button onClick={() => reset()}>Reset</button>
    </div>
  );
}`;

const useSetStateCode = `import type { ChangeEvent } from 'react';
import { createStore, useStore, useSetState } from '@oxog/state';

const store = createStore({
  name: '',
  email: '',
  age: 0,
});

function Form() {
  const { name, email, age } = useStore(store);
  const setState = useSetState(store);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    setState({ [name]: type === 'number' ? Number(value) : value });
  };

  return (
    <form>
      <input name="name" value={name} onChange={handleChange} />
      <input name="email" value={email} onChange={handleChange} />
      <input name="age" type="number" value={age} onChange={handleChange} />
    </form>
  );
}`;

const useTransientSubscribeCode = `import { createStore, useTransientSubscribe } from '@oxog/state';

const store = createStore({
  scrollPosition: 0,
  mousePosition: { x: 0, y: 0 },
});

function Analytics() {
  // Subscribe without causing re-renders
  useTransientSubscribe(
    store,
    s => s.scrollPosition,
    (position, prevPosition) => {
      // Send analytics event
      analytics.track('scroll', { position, prevPosition });
    }
  );

  useTransientSubscribe(
    store,
    s => s.mousePosition,
    (pos) => {
      // Update heatmap without re-rendering
      heatmap.update(pos.x, pos.y);
    }
  );

  return <div>Analytics tracking active</div>;
}`;

export function ReactIntegration() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">React Integration</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Use @oxog/state with React hooks
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">useStore Hook</h2>
          <p className="text-muted-foreground mb-4">
            The primary hook for subscribing to store state changes:
          </p>
          <CodeBlock code={basicHookCode} language="typescript" filename="Counter.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Multiple Selectors</h2>
          <p className="text-muted-foreground mb-4">
            You can call <code>useStore</code> multiple times with different selectors:
          </p>
          <CodeBlock code={multipleSelectorsCode} language="typescript" filename="Profile.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Local Component Stores</h2>
          <p className="text-muted-foreground mb-4">
            Use <code>useCreateStore</code> to create a store scoped to a component:
          </p>
          <CodeBlock code={useCreateStoreCode} language="typescript" filename="LocalStore.tsx" />

          <h2 className="text-2xl font-semibold mb-4">useAction Hook</h2>
          <p className="text-muted-foreground mb-4">
            Convenience hook for selecting actions from the store:
          </p>
          <CodeBlock code={useActionCode} language="typescript" filename="useAction.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Async Patterns</h2>
          <p className="text-muted-foreground mb-4">
            Handle async operations like data fetching:
          </p>
          <CodeBlock code={asyncComponentCode} language="typescript" filename="Async.tsx" />

          <div className="mt-12 mb-8 p-4 rounded-lg bg-primary/5 border border-primary/20">
            <h3 className="text-lg font-semibold text-primary mb-2">New in v1.2.0</h3>
            <p className="text-muted-foreground">
              The following hooks were added in v1.2.0.
            </p>
          </div>

          <h2 className="text-2xl font-semibold mb-4">useShallow Hook</h2>
          <p className="text-muted-foreground mb-4">
            Wrap selectors that return objects to avoid unnecessary re-renders with shallow equality:
          </p>
          <CodeBlock code={useShallowCode} language="typescript" filename="useShallow.tsx" />

          <h2 className="text-2xl font-semibold mb-4">useStoreSelector Hook</h2>
          <p className="text-muted-foreground mb-4">
            Select multiple values with named selectors through a single subscription:
          </p>
          <CodeBlock code={useStoreSelectorCode} language="typescript" filename="useStoreSelector.tsx" />

          <h2 className="text-2xl font-semibold mb-4">useStoreActions Hook</h2>
          <p className="text-muted-foreground mb-4">
            Get multiple actions at once with stable references:
          </p>
          <CodeBlock code={useStoreActionsCode} language="typescript" filename="useStoreActions.tsx" />

          <h2 className="text-2xl font-semibold mb-4">useSetState Hook</h2>
          <p className="text-muted-foreground mb-4">
            Get a stable setState function for partial updates:
          </p>
          <CodeBlock code={useSetStateCode} language="typescript" filename="useSetState.tsx" />

          <h2 className="text-2xl font-semibold mb-4">useTransientSubscribe Hook</h2>
          <p className="text-muted-foreground mb-4">
            Subscribe to state changes without causing re-renders - perfect for analytics and side effects:
          </p>
          <CodeBlock code={useTransientSubscribeCode} language="typescript" filename="useTransientSubscribe.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Performance Tips</h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-2">
            <li><strong>Use selectors</strong>: Only select what you need</li>
            <li><strong>Objects from selectors are fine</strong>: <code>useStore</code> compares selections shallowly by default</li>
            <li><strong>Avoid selecting entire state</strong>: Break into smaller selections</li>
            <li><strong>Use useTransientSubscribe</strong>: For side effects that don't need UI updates</li>
            <li><strong>Local stores</strong>: Use <code>useCreateStore</code> for component-specific state</li>
          </ul>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/docs/selectors"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Selectors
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
