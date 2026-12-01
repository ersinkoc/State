import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const basicTestingCode = `import { createStore } from '@oxog/state';
import { describe, it, expect } from 'vitest';

// A factory gives every test a fresh store
const createCounterStore = () =>
  createStore(
    { count: 0 },
    {
      increment: (state) => ({ count: state.count + 1 }),
      decrement: (state) => ({ count: state.count - 1 }),
      set: (_state, value: number) => ({ count: value }),
    }
  );

describe('Counter Store', () => {
  it('should increment count', () => {
    const store = createCounterStore();

    store.getState().increment();

    expect(store.getState().count).toBe(1);
  });

  it('should decrement count', () => {
    const store = createCounterStore();
    store.set(5);

    store.decrement();

    expect(store.getState().count).toBe(4);
  });
});`;

const testStoreUtilitiesCode = `import { createStore, createTestStore, spyOnStore, assertState, mockAction } from '@oxog/state';
import { describe, it, expect } from 'vitest';

// createTestStore - a store plus assertions and an optional spy
describe('createTestStore', () => {
  it('records changes', () => {
    const t = createTestStore({ initialState: { count: 0 }, spy: true });

    t.store.setState({ count: 1 });

    t.assert.toEqual({ count: 1 });
    expect(t.spy?.changes).toHaveLength(1);
    t.destroy();
  });
});

// spyOnStore / assertState - work with any store
describe('spyOnStore', () => {
  it('tracks state changes', () => {
    const store = createStore({ count: 0, name: 'test' });
    const spy = spyOnStore(store);

    store.setState({ count: 1 });
    store.setState({ count: 2 });

    expect(spy.changes).toHaveLength(2);
    expect(spy.lastState()?.count).toBe(2);
    assertState(store).toHaveSelected((s) => s.name, 'test');
    spy.unsubscribe();
  });
});

// mockAction - wrap a function and count its calls
describe('mockAction', () => {
  it('tracks calls', () => {
    const store = createStore({ count: 0 });
    const add = mockAction((n: number) => store.setState((s) => ({ count: s.count + n })));

    add(2);
    add(3);

    expect(add.callCount).toBe(2);
    expect(add.calls).toEqual([[2], [3]]);
    expect(store.getState().count).toBe(5);
  });
});`;

const asyncTestingCode = `import { createStore } from '@oxog/state';
import { describe, it, expect, vi } from 'vitest';

const createUserStore = () => {
  const store = createStore({
    user: null as { id: string; name: string } | null,
    loading: false,
  });
  return store.action('fetchUser', async (_state, id: string) => {
    store.setState({ loading: true });
    const res = await fetch(\`/api/users/\${id}\`);
    const user = await res.json();
    return { user, loading: false };
  });
};

describe('Async Actions', () => {
  it('should fetch user', async () => {
    // Mock fetch
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ json: () => Promise.resolve({ id: '1', name: 'John' }) })
    );

    const store = createUserStore();

    // Await the async action
    await store.fetchUser('1');

    // Assert final state
    expect(store.getState().user).toEqual({ id: '1', name: 'John' });
    expect(store.getState().loading).toBe(false);

    vi.unstubAllGlobals();
  });
});`;

const reactTestingCode = `import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createStore, useStore } from '@oxog/state';

// Component using a store
const store = createStore(
  { count: 0 },
  { increment: (state) => ({ count: state.count + 1 }) }
);

function Counter() {
  const count = useStore(store, (s) => s.count);
  const increment = useStore(store, (s) => s.increment);

  return <button onClick={() => increment()}>Count: {count}</button>;
}

describe('Counter Component', () => {
  beforeEach(() => {
    // Back to the initial state before each test
    store.reset();
  });

  // Unmount rendered components (automatic only with Vitest globals enabled)
  afterEach(cleanup);

  it('displays current count', () => {
    render(<Counter />);
    expect(screen.getByRole('button').textContent).toBe('Count: 0');
  });

  it('increments on click', () => {
    render(<Counter />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('Count: 1');
  });

  it('re-renders on outside updates', () => {
    render(<Counter />);
    act(() => store.setState({ count: 5 }));
    expect(screen.getByRole('button').textContent).toBe('Count: 5');
  });
});`;

const snapshotTestingCode = `import { createStore, snapshot, stateDiff } from '@oxog/state';
import { describe, it, expect } from 'vitest';

describe('Snapshots', () => {
  it('captures and compares state', () => {
    const store = createStore({ count: 0, name: 'test' });

    // snapshot() returns a deep clone of the current state
    const before = snapshot(store);
    store.setState({ count: 5 });
    const after = snapshot(store);

    expect(before.count).toBe(0);
    expect(stateDiff(before, after)).toEqual({ count: { before: 0, after: 5 } });
  });

  it('restores a saved state', () => {
    const store = createStore({ count: 0 });
    const saved = snapshot(store);

    store.setState({ count: 100 });
    store.setState(saved);

    expect(store.getState().count).toBe(0);
  });
});`;

const pluginTestingCode = `import { createStore, history, hasHistory, persist, createMockStorage } from '@oxog/state';
import { describe, it, expect } from 'vitest';

describe('Plugin Testing', () => {
  it('history: undo/redo', () => {
    const store = createStore({ count: 0 }).use(history({ limit: 10 }));

    store.setState({ count: 1 });
    store.setState({ count: 2 });

    if (!hasHistory(store)) throw new Error('history plugin missing');
    store.undo();
    expect(store.getState().count).toBe(1);

    store.redo();
    expect(store.getState().count).toBe(2);
  });

  it('persist: writes to storage', () => {
    const storage = createMockStorage();

    const store = createStore({ count: 0 }).use(persist({ key: 'test', storage }));

    store.setState({ count: 42 });

    expect(JSON.parse(storage.getItem('test')!)).toEqual({ state: { count: 42 }, version: 0 });
  });
});`;

export function Testing() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold">Testing</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Testing utilities and patterns for @oxog/state
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Testing Basics</h2>
          <p className="text-muted-foreground mb-4">
            Testing stores is straightforward - create a store, call actions, assert state:
          </p>
          <CodeBlock code={basicTestingCode} language="typescript" filename="counter.test.ts" />

          <h2 className="text-2xl font-semibold mb-4">Test Utilities</h2>
          <p className="text-muted-foreground mb-4">
            The package exports test helpers: <code>createTestStore</code>, <code>spyOnStore</code>,{' '}
            <code>assertState</code>, <code>mockAction</code>, <code>createMockStorage</code>,{' '}
            <code>snapshot</code>, <code>stateDiff</code>, <code>delay</code> and <code>flushMicrotasks</code>.
            They are framework-independent; the examples use Vitest:
          </p>
          <CodeBlock code={testStoreUtilitiesCode} language="typescript" filename="utilities.test.ts" />

          <h2 className="text-2xl font-semibold mb-4">Async Actions</h2>
          <p className="text-muted-foreground mb-4">
            Test async actions by awaiting them and asserting the final state:
          </p>
          <CodeBlock code={asyncTestingCode} language="typescript" filename="async.test.ts" />

          <h2 className="text-2xl font-semibold mb-4">React Component Testing</h2>
          <p className="text-muted-foreground mb-4">
            Test components that use stores with React Testing Library:
          </p>
          <CodeBlock code={reactTestingCode} language="typescript" filename="Counter.test.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Snapshot Testing</h2>
          <p className="text-muted-foreground mb-4">
            Capture and compare state with <code>snapshot</code> and <code>stateDiff</code>:
          </p>
          <CodeBlock code={snapshotTestingCode} language="typescript" filename="snapshot.test.ts" />

          <h2 className="text-2xl font-semibold mb-4">Testing Plugins</h2>
          <p className="text-muted-foreground mb-4">
            Test stores with plugins like history and persist:
          </p>
          <CodeBlock code={pluginTestingCode} language="typescript" filename="plugins.test.ts" />

          <h2 className="text-2xl font-semibold mb-4">Testing Tips</h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-2">
            <li><strong>Reset state before tests</strong>: Create a store per test or call <code>store.reset()</code> in beforeEach</li>
            <li><strong>Mock external dependencies</strong>: Fetch, and storage with <code>createMockStorage()</code></li>
            <li><strong>Test actions in isolation</strong>: Unit test store logic separately</li>
            <li><strong>Use snapshots sparingly</strong>: Only for complex, stable structures</li>
          </ul>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/docs/validation"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Validation
          </Link>
          <Link
            to="/docs/typescript"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            TypeScript
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
