import { CodeBlock } from '@/components/code/CodeBlock';
import { Bug, Eye, Clock } from 'lucide-react';

const basicUsageCode = `import { createStore, devtools } from '@oxog/state';

const store = createStore({
  count: 0,
  user: null as string | null,
}).use(devtools({ name: 'My Store' }));

// Open Redux DevTools in your browser to:
// - Inspect the current state
// - See every state change (sent as an 'UPDATE' action)
// - Jump to earlier states, commit, roll back or reset
// Without the extension the plugin does nothing.`;

const optionsCode = `interface DevtoolsOptions {
  // Instance name in DevTools (default: 'OxogState Store')
  name?: string;

  // Connect to DevTools (default: true)
  enabled?: boolean;

  // States kept for time travel (default: 50)
  maxAge?: number;
}`;

const multipleStoresCode = `import { createStore, devtools } from '@oxog/state';

// Each store appears as a separate instance in DevTools
const userStore = createStore({ user: null as string | null })
  .use(devtools({ name: 'User Store' }));

const cartStore = createStore({ items: [] as string[] })
  .use(devtools({ name: 'Shopping Cart' }));

const settingsStore = createStore({ theme: 'dark' })
  .use(devtools({ name: 'Settings' }));`;

const productionCode = `import { createStore, devtools } from '@oxog/state';

// The plugin is enabled by default; switch it off for production builds
const store = createStore({ count: 0 }).use(
  devtools({
    name: 'App Store',
    enabled: process.env.NODE_ENV === 'development',
  })
);

// Or apply the plugin conditionally
const other = createStore({ count: 0 });
if (process.env.NODE_ENV === 'development') {
  other.use(devtools({ name: 'Other Store' }));
}`;

const actionNamesCode = `import { createStore, devtools } from '@oxog/state';

const store = createStore(
  { count: 0 },
  {
    increment: (state) => ({ count: state.count + 1 }),
    setCount: (_state, value: number) => ({ count: value }),
  }
).use(devtools({ name: 'Counter' }));

store.increment();
store.setCount(10);

// DevTools shows two 'UPDATE' actions (each carrying the previous state);
// action names and arguments are not sent.`;

const timeTravelCode = `// Supported DevTools commands:
// - Jump to state / jump to action: applies the state DevTools sends
// - Commit: makes the current state the new starting point
// - Rollback: returns to the last committed state
// - Reset: store.reset() (back to the initial state)
//
// Changes made by these commands are not sent back to DevTools as new actions.
// The connection is closed when the store is destroyed.`;

export function Devtools() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">devtools</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Integration with Redux DevTools for debugging and time-travel
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <div className="flex items-center gap-3 p-4 mb-8 bg-muted rounded-lg">
            <Bug className="w-8 h-8 text-primary" />
            <div>
              <h3 className="font-semibold mb-1">Redux DevTools Integration</h3>
              <p className="text-sm text-muted-foreground">
                Use the Redux DevTools browser extension to debug your state.
                Install from{' '}
                <a
                  href="https://chrome.google.com/webstore/detail/redux-devtools/lmhkpmbekcpmknklioeibfkpmmfibljd"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  Chrome Web Store
                </a>
                {' '}or{' '}
                <a
                  href="https://addons.mozilla.org/en-US/firefox/addon/reduxdevtools/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  Firefox Add-ons
                </a>.
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="store.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Options</h2>
          <CodeBlock code={optionsCode} language="typescript" filename="types.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8 flex items-center gap-2">
            <Eye className="w-6 h-6 text-primary" />
            Multiple Stores
          </h2>
          <p className="text-muted-foreground mb-4">
            Each store appears as a separate instance in DevTools:
          </p>
          <CodeBlock code={multipleStoresCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Production Mode</h2>
          <p className="text-muted-foreground mb-4">
            Disable DevTools in production builds:
          </p>
          <CodeBlock code={productionCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">What DevTools Shows</h2>
          <p className="text-muted-foreground mb-4">
            Every state change is sent as an <code>UPDATE</code> action, whatever caused it:
          </p>
          <CodeBlock code={actionNamesCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8 flex items-center gap-2">
            <Clock className="w-6 h-6 text-primary" />
            Time Travel Debugging
          </h2>
          <p className="text-muted-foreground mb-4">
            The plugin handles these DevTools commands:
          </p>
          <CodeBlock code={timeTravelCode} language="typescript" />

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">DevTools Features</h4>
            <ul className="grid grid-cols-2 gap-2 text-muted-foreground">
              <li>State inspection</li>
              <li>Change history</li>
              <li>Jump to state/action</li>
              <li>Commit / rollback</li>
              <li>Reset</li>
              <li>Multiple instances</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
