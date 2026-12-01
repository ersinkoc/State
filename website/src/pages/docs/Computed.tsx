import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const basicComputedCode = `import { createStore, computed } from '@oxog/state';

const store = createStore({
  items: [
    { id: 1, name: 'Apple', price: 1.5, quantity: 3 },
    { id: 2, name: 'Banana', price: 0.75, quantity: 5 },
  ],
});

// computed(store, selector) returns a function that reads the derived value
const totalItems = computed(store, (state) =>
  state.items.reduce((sum, item) => sum + item.quantity, 0)
);

const totalPrice = computed(store, (state) =>
  state.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
);

console.log(totalItems()); // 8
console.log(totalPrice.get()); // 8.25 (get() is an alias)

// Listen for changes of the derived value
totalItems.subscribe((value, prev) => console.log(\`items \${prev} -> \${value}\`));
store.setState({ items: [] }); // logs: items 8 -> 0`;

const computedWithDepsCode = `import { createStore, computed, combineComputed } from '@oxog/state';

const store = createStore({
  users: [
    { id: 1, name: 'Alice', role: 'admin' },
    { id: 2, name: 'Bob', role: 'user' },
    { id: 3, name: 'Carol', role: 'admin' },
  ],
  filter: 'all' as 'all' | 'admin' | 'user',
});

// A selector can read several state values
const filteredUsers = computed(store, (state) => {
  if (state.filter === 'all') return state.users;
  return state.users.filter((user) => user.role === state.filter);
});

const userCount = computed(store, (state) => state.users.length);

// combineComputed derives from other computed values
const summary = combineComputed(
  [filteredUsers, userCount],
  ([filtered, total]) => \`\${filtered.length} of \${total}\`
);

console.log(summary()); // '3 of 3'
store.setState({ filter: 'admin' });
console.log(summary()); // '2 of 3'`;

const computedReactCode = `import { createStore, computed, useStore } from '@oxog/state';

const store = createStore({
  todos: [] as Array<{ id: number; text: string; completed: boolean }>,
});

const completedCount = computed(store, (s) => s.todos.filter((t) => t.completed).length);
const pendingCount = computed(store, (s) => s.todos.filter((t) => !t.completed).length);
const progress = computed(store, (s) =>
  s.todos.length === 0 ? 0 : Math.round((completedCount() / s.todos.length) * 100)
);

function TodoStats() {
  // Read computed values inside useStore selectors so the component
  // re-renders when they change
  const completed = useStore(store, () => completedCount());
  const pending = useStore(store, () => pendingCount());
  const percent = useStore(store, () => progress());

  return (
    <div>
      <p>Completed: {completed}</p>
      <p>Pending: {pending}</p>
      <progress value={percent} max={100} />
    </div>
  );
}`;

const computedMemoCode = `import { createStore, computed } from '@oxog/state';

const store = createStore({
  data: [] as number[],
  multiplier: 2,
  unrelated: 0,
});

const processed = computed(store, (state) => {
  console.log('computing');
  return state.data.map((n) => n * state.multiplier);
}); // logs: computing (computed eagerly; pass { lazy: true } to defer)

processed(); // cached, no log
processed(); // cached, no log

// Any state change triggers a recomputation of the selector...
store.setState({ data: [1, 2, 3] }); // logs: computing
store.setState({ unrelated: 1 }); // logs: computing
// ...but the value is compared (shallow by default), so subscribers
// are only notified when the result is different.
console.log(processed()); // [2, 4, 6]`;

export function Computed() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold">Computed Values</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Derive values from your state and cache them
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">What are Computed Values?</h2>
          <p className="text-muted-foreground mb-4">
            A computed value is a function created with <code>computed(store, selector)</code>.
            It subscribes to the store, caches the selector's result for the current state and
            notifies its own subscribers when the result changes. Computed values are not stored
            in the state; you read them by calling the function.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <p className="text-muted-foreground mb-4">
            Use the <code>computed</code> function to define derived values:
          </p>
          <CodeBlock code={basicComputedCode} language="typescript" filename="computed.ts" />

          <h2 className="text-2xl font-semibold mb-4">Dependencies</h2>
          <p className="text-muted-foreground mb-4">
            A selector can read any part of the state; use <code>combineComputed</code> to derive from
            other computed values:
          </p>
          <CodeBlock code={computedWithDepsCode} language="typescript" filename="dependencies.ts" />

          <h2 className="text-2xl font-semibold mb-4">Using with React</h2>
          <p className="text-muted-foreground mb-4">
            Read computed values inside a <code>useStore</code> selector:
          </p>
          <CodeBlock code={computedReactCode} language="typescript" filename="TodoStats.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Memoization</h2>
          <p className="text-muted-foreground mb-4">
            The result is cached per state object. There is no fine-grained dependency tracking:
            any change of the store state recomputes the selector, and the new result is compared
            with the previous one (shallow equality, or the <code>equals</code> option):
          </p>
          <CodeBlock code={computedMemoCode} language="typescript" filename="memoization.ts" />

          <h2 className="text-2xl font-semibold mb-4">Best Practices</h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-2">
            <li><strong>Keep computations pure</strong>: No side effects in computed functions</li>
            <li><strong>Use for derived data</strong>: Totals, filtered lists, aggregations</li>
            <li><strong>Chain computed values</strong>: Use <code>combineComputed</code> to build on other computed values</li>
            <li><strong>Clean up</strong>: Call <code>destroy()</code> on computed values you no longer need</li>
          </ul>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/docs/slices"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Slices
          </Link>
          <Link
            to="/docs/federation"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            Store Federation
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
