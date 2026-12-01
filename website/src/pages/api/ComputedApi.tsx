import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const signatureCode = `function computed<TState, TComputed>(
  store: Store<TState>,
  selector: (state: TState) => TComputed,
  options?: ComputedOptions<TState, TComputed>
): Computed<TComputed>

interface ComputedOptions<TState, U> {
  equals?: (a: U, b: U) => boolean; // default: shallow equality
  lazy?: boolean;                    // compute on first read instead of immediately
  cacheSize?: number;                // number of past results to keep (default: 1)
}

interface Computed<U> {
  (): U;                 // read the value
  get(): U;              // alias
  invalidate(): void;    // drop the cache and recompute
  subscribe(listener: (value: U, prevValue: U) => void): () => void;
  getHistory(): U[];     // cached results, newest first
  destroy(): void;       // unsubscribe from the store
}

function combineComputed<TInputs extends Computed<any>[], TOutput>(
  computeds: [...TInputs],
  combiner: (values) => TOutput,
  options?: { equals?: (a: TOutput, b: TOutput) => boolean; cacheSize?: number }
): Computed<TOutput>`;

const basicUsageCode = `import { createStore, computed } from '@oxog/state';

export const store = createStore({
  items: [
    { name: 'Apple', price: 1.5, quantity: 3 },
    { name: 'Banana', price: 0.75, quantity: 5 },
  ],
});

export const totalItems = computed(store, (state) =>
  state.items.reduce((sum, item) => sum + item.quantity, 0)
);
export const totalPrice = computed(store, (state) =>
  state.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
);
export const isEmpty = computed(store, (state) => state.items.length === 0);

console.log(totalItems()); // 8
console.log(totalPrice()); // 8.25
console.log(isEmpty());    // false`;

const dependencyCode = `import { createStore, computed, combineComputed } from '@oxog/state';

const store = createStore({
  users: [
    { id: 1, name: 'Alice', role: 'admin' },
    { id: 2, name: 'Bob', role: 'user' },
  ],
  filter: 'all' as 'all' | 'admin' | 'user',
});

// Reads users and filter
const filteredUsers = computed(store, (state) => {
  if (state.filter === 'all') return state.users;
  return state.users.filter((u) => u.role === state.filter);
});

// Derived from another computed value
const filteredCount = combineComputed([filteredUsers], ([users]) => users.length);

store.setState({ filter: 'admin' });
console.log(filteredCount()); // 1`;

const memoizationCode = `import { createStore, computed } from '@oxog/state';

const store = createStore({ numbers: [1, 2, 3, 4, 5] });

const sumOfLargeSquares = computed(
  store,
  (state) => {
    console.log('Computing...');
    return state.numbers
      .map((n) => n * n)
      .filter((n) => n > 10)
      .reduce((sum, n) => sum + n, 0);
  },
  { lazy: true, cacheSize: 3 }
);

sumOfLargeSquares(); // Logs: "Computing..." (lazy: first read)
sumOfLargeSquares(); // No log - cached

// Once read, the computed value is subscribed and recomputes on every change
store.setState({ numbers: [1, 2, 3, 4, 5, 6] }); // Logs: "Computing..."
console.log(sumOfLargeSquares()); // 77
console.log(sumOfLargeSquares.getHistory()); // [77, 41]`;

const reactUsageCode = `import { useStore } from '@oxog/state';
import { store, totalItems, totalPrice, isEmpty } from './cart';

function CartSummary() {
  // Read computed values inside useStore selectors
  const items = useStore(store, () => totalItems());
  const price = useStore(store, () => totalPrice());
  const empty = useStore(store, () => isEmpty());

  if (empty) {
    return <p>Your cart is empty</p>;
  }

  return (
    <div>
      <p>Items: {items}</p>
      <p>Total: \${price.toFixed(2)}</p>
    </div>
  );
}`;

export function ComputedApi() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold font-mono">computed</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Create cached derived values from store state
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Signature</h2>
          <CodeBlock code={signatureCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4">Description</h2>
          <p className="text-muted-foreground mb-4">
            <code>computed</code> subscribes to a store and caches the selector's result for the
            current state. When the store state changes the selector runs again; subscribers of the
            computed value are notified only if the new result is not equal to the previous one.
            There is no per-property dependency tracking.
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
                <td className="py-2">The store to derive from</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>selector</code></td>
                <td className="py-2 pr-4"><code>(state: TState) =&gt; TComputed</code></td>
                <td className="py-2">Function that derives the value from state</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>options</code></td>
                <td className="py-2 pr-4"><code>ComputedOptions</code></td>
                <td className="py-2">Optional: <code>equals</code>, <code>lazy</code>, <code>cacheSize</code></td>
              </tr>
            </tbody>
          </table>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="computed.ts" />

          <h2 className="text-2xl font-semibold mb-4">Dependencies</h2>
          <p className="text-muted-foreground mb-4">
            A selector can read any state; <code>combineComputed</code> derives from other computed values:
          </p>
          <CodeBlock code={dependencyCode} language="typescript" filename="dependencies.ts" />

          <h2 className="text-2xl font-semibold mb-4">Memoization</h2>
          <p className="text-muted-foreground mb-4">
            Results are cached; <code>lazy</code> defers the first computation and{' '}
            <code>cacheSize</code> keeps past results:
          </p>
          <CodeBlock code={memoizationCode} language="typescript" filename="memoization.ts" />

          <h2 className="text-2xl font-semibold mb-4">React Usage</h2>
          <CodeBlock code={reactUsageCode} language="typescript" filename="CartSummary.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Returns</h2>
          <p className="text-muted-foreground mb-4">
            Returns a <code>Computed</code> function. Call it (or <code>.get()</code>) to read the
            value. It is not part of the store state.
          </p>

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Best Practices</h4>
            <ul className="list-disc list-inside text-muted-foreground">
              <li>Keep computed functions pure (no side effects)</li>
              <li>Use for derived data: totals, filtered lists, aggregations</li>
              <li>Use <code>combineComputed</code> to build on other computed values</li>
              <li>Call <code>destroy()</code> when the value is no longer needed</li>
            </ul>
          </div>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/api/create-slice"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            createSlice
          </Link>
          <Link
            to="/api/create-federation"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            createFederation
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
