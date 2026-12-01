import { CodeBlock } from '@/components/code/CodeBlock';
import { Radio, TabletSmartphone } from 'lucide-react';

const basicUsageCode = `import { createStore, sync } from '@oxog/state';

const store = createStore({
  user: null as string | null,
  theme: 'light',
}).use(sync({ channel: 'app-state' }));

// Every change is sent to the other tabs that use the same channel
store.setState({ theme: 'dark' });`;

const optionsCode = `interface SyncOptions {
  // BroadcastChannel name (default: 'oxog-state')
  channel?: string;
}`;

const triggerSyncCode = `import { createStore, sync, triggerSync } from '@oxog/state';

const store = createStore({ count: 0 }).use(sync({ channel: 'my-app' }));

// Send the current state to the other tabs right now
triggerSync(store, 'my-app');`;

const reactExampleCode = `import { createStore, sync, useStore } from '@oxog/state';

const store = createStore({ theme: 'light' }).use(sync({ channel: 'theme' }));

function ThemeSwitcher() {
  const theme = useStore(store, (s) => s.theme);

  return (
    <div>
      <h3>Current theme: {theme}</h3>
      <p>Open this page in another tab and change the theme there.</p>
      <button onClick={() => store.setState({ theme: 'light' })}>Light</button>
      <button onClick={() => store.setState({ theme: 'dark' })}>Dark</button>
    </div>
  );
}`;

export function Sync() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">sync</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Synchronize state across browser tabs using BroadcastChannel
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <div className="flex items-center gap-3 p-4 mb-8 bg-muted rounded-lg">
            <Radio className="w-8 h-8 text-primary" />
            <div>
              <h3 className="font-semibold mb-1">Tab Synchronization</h3>
              <p className="text-sm text-muted-foreground">
                Every local change is broadcast to the other tabs of the same origin that use the same channel.
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="store.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Options</h2>
          <CodeBlock code={optionsCode} language="typescript" filename="types.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8 flex items-center gap-2">
            <TabletSmartphone className="w-6 h-6 text-primary" />
            How It Works
          </h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-2 mb-4">
            <li>After every local change the whole state is posted to the channel. Action functions are left out of the message.</li>
            <li>A tab that receives a message applies it with <code>setState</code> (a shallow merge) and does not broadcast it back.</li>
            <li>A newly opened tab does not broadcast its initial state: it asks the open tabs for their state and applies the first reply, unless it has already changed its state or received a change. Without other tabs it keeps its initial state (combine with <code>persist</code> to start from the saved state).</li>
            <li>There is no partial sync, debouncing or conflict resolution: the last message a tab receives wins.</li>
            <li><code>destroy()</code> closes the channel.</li>
          </ul>

          <h2 className="text-2xl font-semibold mb-4 mt-8">triggerSync</h2>
          <p className="text-muted-foreground mb-4">
            Broadcast the current state manually:
          </p>
          <CodeBlock code={triggerSyncCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">React Example</h2>
          <CodeBlock code={reactExampleCode} language="typescript" filename="ThemeSwitcher.tsx" />

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Browser Support</h4>
            <p className="text-muted-foreground">
              Uses the{' '}
              <a
                href="https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                BroadcastChannel API
              </a>
              . Where it is not available the plugin logs a warning and does nothing.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
