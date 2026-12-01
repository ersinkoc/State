import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft, Shield, Code2 } from 'lucide-react';
import { CodeBlock } from '@/components/code/CodeBlock';

const basicTypesCode = `import { createStore } from '@oxog/state';

interface User {
  id: string;
  name: string;
  email: string;
}

// Define your state type
interface AppState {
  count: number;
  user: User | null;
  items: string[];
}

// Create a typed store
const store = createStore<AppState>({
  count: 0,
  user: null,
  items: [],
});

store.setState({ user: { id: '1', name: 'Ada', email: 'ada@example.com' } }); // OK
// store.setState({ count: '1' }); // Error: string is not assignable to number`;

const actionsTypesCode = `import { createStore } from '@oxog/state';

interface CounterState {
  count: number;
}

const initialState: CounterState = { count: 0 };

// Actions passed as the second argument get a typed \`state\` parameter,
// and the bound actions are typed from their definitions
const store = createStore(initialState, {
  increment: (state) => ({ count: state.count + 1 }),
  decrement: (state) => ({ count: state.count - 1 }),
  setCount: (_state, value: number) => ({ count: value }),
});

// Type-safe action calls, on the store and on the state
store.increment();              // OK
store.getState().setCount(10);  // OK
// store.setCount('10');        // Error: string is not assignable to number

// Inline ($-prefixed) actions need an annotated state parameter
const inline = createStore({
  count: 0,
  $double: (state: CounterState) => ({ count: state.count * 2 }),
});
inline.double();`;

const selectorTypesCode = `import { createStore, useStore } from '@oxog/state';

interface User {
  id: string;
  name: string;
}

interface AppState {
  users: User[];
  selectedId: string | null;
}

const store = createStore<AppState>({ users: [], selectedId: null });

// Selector with inferred return type
function useSelectedUser() {
  return useStore(store, (state) => {
    if (!state.selectedId) return null;
    return state.users.find((u) => u.id === state.selectedId);
  }); // Type: User | null | undefined
}

// Selector with explicit return type
function useUserCount(): number {
  return useStore(store, (state) => state.users.length);
}

// Multiple selectors
function useUserState() {
  const users = useStore(store, (s) => s.users);
  const selectedId = useStore(store, (s) => s.selectedId);

  return { users, selectedId };
}`;

const pluginTypesCode = `import { createStore, type Plugin, type Store } from '@oxog/state';

interface ConsoleOptions {
  prefix?: string;
}

// A plugin is an object with a name, a version and install(store, options)
function consolePlugin<TState>(options: ConsoleOptions = {}): Plugin<TState> {
  const prefix = options.prefix ?? '[Store]';
  return {
    name: 'console-plugin',
    version: '1.0.0',
    install(store: Store<TState>) {
      store.subscribe((state, prevState) => {
        console.info(\`\${prefix} State changed:\`, { prevState, state });
      });
    },
    onError(error) {
      console.error(prefix, error);
    },
  };
}

// The state type is inferred from the store
const store = createStore({ count: 0 }).use(consolePlugin({ prefix: '[Counter]' }));`;

const strictModeCode = `{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  }
}`;

export function TypeScript() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">TypeScript</h1>
        <p className="text-xl text-muted-foreground mb-8">
          TypeScript types for stores, actions, selectors and plugins
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <div className="flex items-center gap-3 p-4 mb-8 bg-muted rounded-lg">
            <Shield className="w-8 h-8 text-primary" />
            <div>
              <h3 className="font-semibold mb-1">Built with TypeScript</h3>
              <p className="text-sm text-muted-foreground">
                @oxog/state is written in TypeScript with strict mode enabled and ships its own
                type definitions.
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
            <Code2 className="w-6 h-6 text-primary" />
            Basic Types
          </h2>
          <p className="text-muted-foreground mb-4">
            Define your state interface for full type checking:
          </p>
          <CodeBlock code={basicTypesCode} language="typescript" filename="types.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Typed Actions</h2>
          <p className="text-muted-foreground mb-4">
            Actions defined in the second argument of <code>createStore</code> are typed from their definitions:
          </p>
          <CodeBlock code={actionsTypesCode} language="typescript" filename="actions.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Typed Selectors</h2>
          <p className="text-muted-foreground mb-4">
            Selectors automatically infer their return type from the callback:
          </p>
          <CodeBlock code={selectorTypesCode} language="typescript" filename="selectors.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Plugin Types</h2>
          <p className="text-muted-foreground mb-4">
            Write a plugin as a function that returns a <code>Plugin</code>:
          </p>
          <CodeBlock code={pluginTypesCode} language="typescript" filename="plugin.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Strict Mode</h2>
          <p className="text-muted-foreground mb-4">
            The examples on this site are checked with TypeScript strict mode:
          </p>
          <CodeBlock code={strictModeCode} language="json" filename="tsconfig.json" />

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Type Exports</h4>
            <p className="text-muted-foreground mb-2">
              Commonly used types exported from the main package:
            </p>
            <CodeBlock
              code={`import type {
  Store,
  Plugin,
  Selector,
  Listener,
  EqualityFn,
  CreatedStore,
  DeepPartial,
  StorageLike,
  HistoryStore,
  ValidationAPI,
} from '@oxog/state';`}
              language="typescript"
            />
          </div>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/docs/plugins"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Plugins
          </Link>
          <Link
            to="/docs/best-practices"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            Best Practices
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
