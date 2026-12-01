import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const signatureCode = `function logger<TState = unknown>(options?: LoggerOptions<TState>): Plugin<TState>
function createLogger<TState = unknown>(defaults?: LoggerOptions<TState>): (options?: LoggerOptions<TState>) => Plugin<TState>

interface LoggerOptions<TState> {
  level?: 'debug' | 'info' | 'warn' | 'error';
  logger?: Console;
  collapsed?: boolean;
  diff?: boolean;
  colors?: boolean;
  timestamp?: boolean;
  filter?: (state: TState, prevState: TState) => boolean;
  stateTransformer?: (state: TState) => unknown;
  actionName?: string | ((state: TState, prevState: TState) => string);
  name?: string;
  enabled?: boolean;
}`;

const basicUsageCode = `import { createStore, logger } from '@oxog/state';

const store = createStore(
  { count: 0 },
  { increment: (state) => ({ count: state.count + 1 }) }
).use(logger({ timestamp: false }));

store.increment();
// Console output (Node; in browsers the groups are collapsed and colored):
// Store STATE_CHANGE
//   prev state: { count: 0, increment: [Function: increment] }
//   next state: { count: 1, increment: [Function: increment] }
//   diff:
//     count: 0 → 1`;

const optionsCode = `import { createStore, logger, createLogger } from '@oxog/state';

// Using logger with options
const store = createStore({ count: 0 }).use(
  logger({
    name: 'Counter',     // Prefix of each log title
    collapsed: false,    // Use console.group instead of groupCollapsed
    diff: true,          // Show changed keys
    timestamp: true,     // Append the time to the title
    actionName: (state, prev) => \`count \${prev.count} -> \${state.count}\`,
    stateTransformer: (state) => ({ ...state }), // What is printed
  })
);

// Or use createLogger for reusable defaults
const devLogger = createLogger<{ count: number }>({
  collapsed: true,
  diff: true,
});

const store2 = createStore({ count: 0 }).use(devLogger({ name: 'Store 2' }));`;

const filterCode = `import { createStore, logger } from '@oxog/state';

const store = createStore({
  count: 0,
  lastUpdated: Date.now(),
}).use(
  logger({
    // Only log changes of count
    filter: (state, prevState) => state.count !== prevState.count,
  })
);

store.setState({ count: 1, lastUpdated: Date.now() }); // logged
store.setState({ lastUpdated: Date.now() });           // not logged`;

const productionCode = `import { createStore, logger } from '@oxog/state';

// Use the enabled option...
const store = createStore({ count: 0 }).use(
  logger({ enabled: process.env.NODE_ENV !== 'production' })
);

// ...or only add the logger in development
const other = createStore({ count: 0 });
if (process.env.NODE_ENV === 'development') {
  other.use(logger({ collapsed: true, diff: true }));
}`;

export function Logger() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold font-mono">logger</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Development logging with diff, timestamps, and filtering
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Signature</h2>
          <CodeBlock code={signatureCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4">Description</h2>
          <p className="text-muted-foreground mb-4">
            The <code>logger</code> plugin logs state changes to the console during
            development. It supports collapsible groups, state diffs, timestamps,
            and custom filtering. Every change is logged under one action name
            (<code>'STATE_CHANGE'</code> by default); action names of the store are not known to the logger.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Options</h2>
          <table className="w-full text-left border-collapse mb-8">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-4">Option</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Default</th>
                <th className="py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>level</code></td>
                <td className="py-2 pr-4"><code>string</code></td>
                <td className="py-2 pr-4"><code>'debug'</code></td>
                <td className="py-2">Minimum level; changes are logged at 'info', so 'warn'/'error' log nothing</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>collapsed</code></td>
                <td className="py-2 pr-4"><code>boolean</code></td>
                <td className="py-2 pr-4"><code>true</code></td>
                <td className="py-2">Collapse console groups</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>diff</code></td>
                <td className="py-2 pr-4"><code>boolean</code></td>
                <td className="py-2 pr-4"><code>true</code></td>
                <td className="py-2">Show state diff</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>timestamp</code></td>
                <td className="py-2 pr-4"><code>boolean</code></td>
                <td className="py-2 pr-4"><code>true</code></td>
                <td className="py-2">Show timestamps</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>filter</code></td>
                <td className="py-2 pr-4"><code>function</code></td>
                <td className="py-2 pr-4"><code>undefined</code></td>
                <td className="py-2"><code>(state, prevState) =&gt; boolean</code>; return false to skip a change</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>name</code></td>
                <td className="py-2 pr-4"><code>string</code></td>
                <td className="py-2 pr-4"><code>'Store'</code></td>
                <td className="py-2">Prefix of each log title</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>actionName</code></td>
                <td className="py-2 pr-4"><code>string | function</code></td>
                <td className="py-2 pr-4"><code>'STATE_CHANGE'</code></td>
                <td className="py-2">Title of each log entry</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>enabled</code></td>
                <td className="py-2 pr-4"><code>boolean</code></td>
                <td className="py-2 pr-4"><code>true</code></td>
                <td className="py-2">Turn logging off</td>
              </tr>
            </tbody>
          </table>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="logger.ts" />

          <h2 className="text-2xl font-semibold mb-4">Custom Options</h2>
          <CodeBlock code={optionsCode} language="typescript" filename="options.ts" />

          <h2 className="text-2xl font-semibold mb-4">Filtering Logs</h2>
          <p className="text-muted-foreground mb-4">
            Use the filter option to only log specific state changes:
          </p>
          <CodeBlock code={filterCode} language="typescript" filename="filter.ts" />

          <h2 className="text-2xl font-semibold mb-4">Production Usage</h2>
          <p className="text-muted-foreground mb-4">
            Only enable logging in development, with <code>enabled</code> or conditionally:
          </p>
          <CodeBlock code={productionCode} language="typescript" filename="production.ts" />

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Note</h4>
            <p className="text-muted-foreground">
              The logger plugin should only be used in development. Make sure to
              conditionally add it based on your environment to avoid console
              noise in production.
            </p>
          </div>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/api/sync"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            sync
          </Link>
          <Link
            to="/api/effects"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            effects
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
