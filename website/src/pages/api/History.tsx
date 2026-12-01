import { CodeBlock } from '@/components/code/CodeBlock';
import { RefreshCw, Undo2, Redo2, History as HistoryIcon } from 'lucide-react';

const basicUsageCode = `import { createStore, history, hasHistory } from '@oxog/state';

const store = createStore({
  count: 0,
  items: [] as string[],
}).use(history());

// Make some changes
store.setState({ count: 1 });
store.setState({ count: 2 });
store.setState({ count: 3 });

// The plugin adds undo/redo at runtime; hasHistory() narrows the type
if (hasHistory(store)) {
  store.undo(); // count: 2
  store.undo(); // count: 1
  store.redo(); // count: 2
}
console.log(store.getState().count); // 2`;

const optionsCode = `interface HistoryOptions<TState> {
  // Maximum number of undo steps (default: 50)
  limit?: number;

  // Only changes to these top-level keys create a history entry (default: any change)
  keys?: Array<keyof TState>;
}`;

const limitedHistoryCode = `import { createStore, history, hasHistory } from '@oxog/state';

const store = createStore({ count: 0 }).use(history({ limit: 50 }));

// When the limit is exceeded, the oldest entries are removed
for (let i = 1; i <= 100; i++) {
  store.setState({ count: i });
}

// Only the last 50 steps can be undone
if (hasHistory(store)) {
  while (store.canUndo()) store.undo();
}
console.log(store.getState().count); // 50`;

const filteredHistoryCode = `import { createStore, history, hasHistory } from '@oxog/state';

const store = createStore({
  text: '',
  cursorPosition: 0,
}).use(
  history({
    // Only text changes create history entries, cursor movement does not
    keys: ['text'],
  })
);

store.setState({ text: 'h', cursorPosition: 1 });
store.setState({ text: 'he', cursorPosition: 2 });
store.setState({ cursorPosition: 0 }); // not recorded

if (hasHistory(store)) {
  store.undo();
  console.log(store.getState().text); // 'h'
}`;

const pathsHistoryCode = `import { createStore, history, hasHistory } from '@oxog/state';

const store = createStore({ count: 0 }).use(history());

store.setState({ count: 1 });

if (hasHistory(store)) {
  // undo()/redo() are not recorded as new changes (also inside batch())
  store.undo();
  console.log(store.canUndo(), store.canRedo()); // false true

  // A new change clears the redo stack
  store.setState({ count: 5 });
  console.log(store.canRedo()); // false

  // Forget all undo/redo steps
  store.clearHistory();
  console.log(store.canUndo()); // false
}`;

const historyStateCode = `import { createStore, history, type HistoryStore } from '@oxog/state';

interface Doc {
  text: string;
}

// Or cast once instead of calling hasHistory() everywhere
const base = createStore<Doc>({ text: '' }).use(history());
export const store = base as typeof base & HistoryStore<Doc>;

store.setState({ text: 'draft' });
console.log(store.canUndo()); // true
console.log(store.canRedo()); // false`;

const reactExampleCode = `import { useEffect } from 'react';
import { useStore } from '@oxog/state';
import { store } from './store';

function UndoRedoControls() {
  // Re-evaluated after every state change
  const canUndo = useStore(store, () => store.canUndo());
  const canRedo = useStore(store, () => store.canRedo());

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="flex gap-2">
      <button onClick={() => store.undo()} disabled={!canUndo}>
        Undo
      </button>
      <button onClick={() => store.redo()} disabled={!canRedo}>
        Redo
      </button>
    </div>
  );
}`;

export function History() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">history</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Enable undo/redo functionality with configurable history tracking
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <div className="flex items-center gap-3 p-4 mb-8 bg-muted rounded-lg">
            <RefreshCw className="w-8 h-8 text-primary" />
            <div>
              <h3 className="font-semibold mb-1">Undo/Redo Made Simple</h3>
              <p className="text-sm text-muted-foreground">
                Adds undo(), redo(), canUndo(), canRedo() and clearHistory() to the store.
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="store.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Options</h2>
          <CodeBlock code={optionsCode} language="typescript" filename="types.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8 flex items-center gap-2">
            <HistoryIcon className="w-6 h-6 text-primary" />
            History Limit
          </h2>
          <p className="text-muted-foreground mb-4">
            Cap the number of undo steps (default 50):
          </p>
          <CodeBlock code={limitedHistoryCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Tracking Specific Keys</h2>
          <p className="text-muted-foreground mb-4">
            Only record changes to some keys. Undo restores the whole recorded state:
          </p>
          <CodeBlock code={filteredHistoryCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Undo, Redo and Clear</h2>
          <p className="text-muted-foreground mb-4">
            Undo and redo are not recorded as new changes; a new change clears the redo stack:
          </p>
          <CodeBlock code={pathsHistoryCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8 flex items-center gap-2">
            <Undo2 className="w-5 h-5 text-primary" />
            <Redo2 className="w-5 h-5 text-primary" />
            Typing the Store
          </h2>
          <p className="text-muted-foreground mb-4">
            The methods are added at runtime, so the store type does not include them. Use{' '}
            <code>hasHistory(store)</code> or cast to <code>HistoryStore</code>:
          </p>
          <CodeBlock code={historyStateCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">React Example</h2>
          <p className="text-muted-foreground mb-4">
            Build undo/redo controls in React:
          </p>
          <CodeBlock code={reactExampleCode} language="typescript" filename="UndoRedo.tsx" />

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Methods Added to Store</h4>
            <ul className="space-y-2 text-muted-foreground">
              <li><code>store.undo()</code> - Undo last change</li>
              <li><code>store.redo()</code> - Redo last undone change</li>
              <li><code>store.canUndo()</code> - Check if undo is available</li>
              <li><code>store.canRedo()</code> - Check if redo is available</li>
              <li><code>store.clearHistory()</code> - Clear all undo/redo steps</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
