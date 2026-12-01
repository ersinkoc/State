import { CodeBlock } from '@/components/code/CodeBlock';

const getStateCode = `import { createStore } from '@oxog/state';

const store = createStore({ count: 0, name: 'John' });

// Get current state
const state = store.getState();
console.log(state); // { count: 0, name: 'John' }

// getState() returns the live state object: treat it as read-only.
// Mutating it bypasses subscribers; use setState, merge or the immer plugin.`;

const setStateCode = `import { createStore } from '@oxog/state';

const store = createStore({ count: 0, name: 'John' });

// Update with partial object (shallow merge)
store.setState({ count: 10 });

// Update with function
store.setState((state) => ({ count: state.count + 1 }));

// Update multiple properties
store.setState({ count: 5, name: 'Jane' });
console.log(store.getState()); // { count: 5, name: 'Jane' }`;

const subscribeCode = `import { createStore } from '@oxog/state';

const store = createStore({ count: 0, name: 'John' });

// Subscribe to all changes
const unsubscribe = store.subscribe((state, prevState) => {
  console.log('Changed:', prevState.count, '->', state.count);
});

// Subscribe to a selected value (compared with shallow equality by default)
const unsubCount = store.subscribe(
  (state) => state.count,
  (count, prevCount) => {
    console.log('Count changed:', prevCount, '->', count);
  }
);

store.setState({ name: 'Jane' }); // logs: Changed: 0 -> 0
store.setState({ count: 1 });     // logs: Changed: 0 -> 1, Count changed: 0 -> 1

// Unsubscribe
unsubscribe();
unsubCount();`;

const mergeCode = `import { createStore } from '@oxog/state';

const store = createStore({
  user: { name: 'John', age: 30 },
  settings: { theme: 'light' },
});

// Deep merge
store.merge({
  user: { name: 'Jane' }, // Only updates name, keeps age
  settings: { theme: 'dark' },
});

console.log(store.getState());
// { user: { name: 'Jane', age: 30 }, settings: { theme: 'dark' } }`;

const resetCode = `import { createStore } from '@oxog/state';

const store = createStore({ count: 0, name: 'John' });

store.setState({ count: 100, name: 'Jane' });

// Reset to initial state (notifies subscribers)
store.reset();
console.log(store.getState()); // { count: 0, name: 'John' }`;

export function StoreMethods() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* getState */}
        <section>
          <h1 className="text-4xl font-bold mb-4">Store API Reference</h1>
          <h2 className="text-3xl font-bold mb-4">getState</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Get the current state snapshot
          </p>

          <div className="prose prose-slate dark:prose-invert max-w-none">
            <h3 className="text-xl font-semibold mb-2">Signature</h3>
            <CodeBlock
              code={`function getState(): TState`}
              language="typescript"
            />

            <h3 className="text-xl font-semibold mb-2">Example</h3>
            <CodeBlock code={getStateCode} language="typescript" />
          </div>
        </section>

        {/* setState */}
        <section>
          <h2 className="text-3xl font-bold mb-4">setState</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Update state with partial object or function
          </p>

          <div className="prose prose-slate dark:prose-invert max-w-none">
            <h3 className="text-xl font-semibold mb-2">Signature</h3>
            <CodeBlock
              code={`function setState(
  partial: Partial<TState> | ((state: TState) => Partial<TState>)
): void`}
              language="typescript"
            />

            <h3 className="text-xl font-semibold mb-2">Example</h3>
            <CodeBlock code={setStateCode} language="typescript" />

            <ul className="list-disc list-inside text-muted-foreground space-y-2">
              <li>An update (or updater result) of <code>null</code> or <code>undefined</code> changes nothing and notifies no one.</li>
              <li>Any other non-object update (a string, array, number or boolean) throws a <code>StoreError</code> with <code>code === StoreErrorCode.INVALID_STATE_UPDATE</code> and leaves the state unchanged.</li>
            </ul>
          </div>
        </section>

        {/* subscribe */}
        <section>
          <h2 className="text-3xl font-bold mb-4">subscribe</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Listen to state changes
          </p>

          <div className="prose prose-slate dark:prose-invert max-w-none">
            <h3 className="text-xl font-semibold mb-2">Signature</h3>
            <CodeBlock
              code={`// Subscribe to all changes
function subscribe(listener: Listener<TState>): () => void;

// Subscribe with selector
function subscribe<TSelected>(
  selector: Selector<TState, TSelected>,
  listener: Listener<TSelected>,
  equalityFn?: EqualityFn<TSelected>
): () => void;`}
              language="typescript"
            />

            <h3 className="text-xl font-semibold mb-2">Example</h3>
            <CodeBlock code={subscribeCode} language="typescript" />

            <ul className="list-disc list-inside text-muted-foreground space-y-2">
              <li>A listener that throws is reported (<code>console.error</code> and plugin <code>onError</code>) and does not stop the other listeners.</li>
              <li>A <code>setState</code> called from inside a listener is delivered after the current notification pass.</li>
              <li>A listener added during a notification is first called for the next change.</li>
              <li>Using a destroyed store throws a <code>StoreError</code> with <code>code === StoreErrorCode.STORE_DESTROYED</code> (plugin registration errors are <code>StoreError</code>s too).</li>
            </ul>
          </div>
        </section>

        {/* merge */}
        <section>
          <h2 className="text-3xl font-bold mb-4">merge</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Deep merge state
          </p>

          <div className="prose prose-slate dark:prose-invert max-w-none">
            <h3 className="text-xl font-semibold mb-2">Signature</h3>
            <CodeBlock
              code={`function merge(partial: DeepPartial<TState>): void`}
              language="typescript"
            />

            <h3 className="text-xl font-semibold mb-2">Example</h3>
            <CodeBlock code={mergeCode} language="typescript" />
          </div>
        </section>

        {/* reset */}
        <section>
          <h2 className="text-3xl font-bold mb-4">reset</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Reset to initial state
          </p>

          <div className="prose prose-slate dark:prose-invert max-w-none">
            <h3 className="text-xl font-semibold mb-2">Signature</h3>
            <CodeBlock
              code={`function reset(): void`}
              language="typescript"
            />

            <h3 className="text-xl font-semibold mb-2">Example</h3>
            <CodeBlock code={resetCode} language="typescript" />
          </div>
        </section>
      </div>
    </div>
  );
}
