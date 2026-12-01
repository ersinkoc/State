import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const signatureCode = `function useStoreSelector<TState, TSelectors extends Record<string, (state: TState) => any>>(
  store: Store<TState>,
  selectors: TSelectors
): { [K in keyof TSelectors]: ReturnType<TSelectors[K]> }`;

const basicUsageCode = `import { createStore, useStoreSelector } from '@oxog/state';

export const store = createStore({
  users: [
    { id: 1, name: 'Alice', active: true },
    { id: 2, name: 'Bob', active: false },
  ],
  orders: [
    { total: 100 },
    { total: 200 },
  ],
});

function Dashboard() {
  // Select several derived values through one subscription
  const { userCount, activeCount, totalRevenue } = useStoreSelector(store, {
    userCount: (s) => s.users.length,
    activeCount: (s) => s.users.filter((u) => u.active).length,
    totalRevenue: (s) => s.orders.reduce((sum, o) => sum + o.total, 0),
  });

  return (
    <div>
      <p>Total Users: {userCount}</p>
      <p>Active Users: {activeCount}</p>
      <p>Revenue: \${totalRevenue}</p>
    </div>
  );
}`;

const independentSubscriptionsCode = `import { useStoreSelector } from '@oxog/state';
import { store } from './store';

function Stats() {
  // All selectors run on every store change; the component re-renders only
  // when at least one result differs (each value is compared shallowly)
  const stats = useStoreSelector(store, {
    totalUsers: (s) => s.users.length,
    avgOrderValue: (s) => {
      const total = s.orders.reduce((sum, o) => sum + o.total, 0);
      return s.orders.length ? total / s.orders.length : 0;
    },
  });

  return (
    <div>
      <p>Users: {stats.totalUsers}</p>
      <p>Avg Order: \${stats.avgOrderValue.toFixed(2)}</p>
    </div>
  );
}`;

const typeInferenceCode = `import { useStoreSelector } from '@oxog/state';
import { store } from './store';

function Names() {
  // Types are inferred from the selectors
  const result = useStoreSelector(store, {
    count: (s) => s.users.length,            // number
    names: (s) => s.users.map((u) => u.name), // string[]
    first: (s) => s.users[0],                 // { id: number; name: string; active: boolean }
  });

  return <p>{result.count}: {result.names.join(', ')} (first: {result.first?.name})</p>;
}`;

export function UseStoreSelector() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold font-mono">useStoreSelector</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Select multiple values with named selectors in one subscription
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Signature</h2>
          <CodeBlock code={signatureCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4">Description</h2>
          <p className="text-muted-foreground mb-4">
            <code>useStoreSelector</code> allows you to select multiple derived values
            from the store using named selectors. It uses a single <code>useStore</code> subscription:
            on each store change every selector runs, and the previous result object is kept while
            every value is shallowly equal, so the component only re-renders when a selected value
            changes.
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
                <td className="py-2 pr-4"><code>store</code></td>
                <td className="py-2 pr-4"><code>Store&lt;TState&gt;</code></td>
                <td className="py-2">The store to select from</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>selectors</code></td>
                <td className="py-2 pr-4"><code>Record&lt;string, Selector&gt;</code></td>
                <td className="py-2">Object of named selector functions</td>
              </tr>
            </tbody>
          </table>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="Dashboard.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Re-render Behavior</h2>
          <p className="text-muted-foreground mb-4">
            Results are compared value by value:
          </p>
          <CodeBlock code={independentSubscriptionsCode} language="typescript" filename="Stats.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Type Inference</h2>
          <p className="text-muted-foreground mb-4">
            Return types are automatically inferred from selector functions:
          </p>
          <CodeBlock code={typeInferenceCode} language="typescript" filename="types.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Returns</h2>
          <p className="text-muted-foreground mb-4">
            Returns an object with the same keys as the selectors input, where each
            value is the result of calling that selector with the current state.
          </p>

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Performance Note</h4>
            <p className="text-muted-foreground">
              Selectors run on every store change, so keep them cheap or derive expensive values
              with <code>computed</code>. Each value is compared shallowly, so a selector may return a
              new array with the same items (an object selected with <code>useStore</code> compares
              its values by reference).
            </p>
          </div>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/api/use-action"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            useAction
          </Link>
          <Link
            to="/api/use-set-state"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            useSetState
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
