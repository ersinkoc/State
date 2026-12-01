import { CodeBlock } from '@/components/code/CodeBlock';
import { Database, HardDrive, Zap } from 'lucide-react';

const basicUsageCode = `import { createStore, persist } from '@oxog/state';

const store = createStore({
  user: null as string | null,
  theme: 'light',
}).use(persist({ key: 'app-state' }));

// Saved state is merged into the store when the plugin is installed;
// every change is written to localStorage as { state, version }
store.setState({ theme: 'dark' });`;

const optionsCode = `interface PersistOptions<TState> {
  // Required: storage key
  key: string;

  // Storage backend with getItem/setItem/removeItem (default: localStorage;
  // without \`window\` the default storage does nothing)
  storage?: StorageLike;

  // Choose what to save (partialize wins over whitelist, whitelist over blacklist)
  partialize?: (state: TState) => Partial<TState>;
  whitelist?: Array<keyof TState>;
  blacklist?: Array<keyof TState>;

  // Combine saved and current state (default: deep merge)
  merge?: (persistedState: Partial<TState>, currentState: TState) => TState;

  // Versioning: migrate runs when the saved version is lower than \`version\`
  version?: number; // default 0
  migrate?: (persistedState: unknown, version: number) => TState;

  // Custom (de)serialization and encryption
  serialize?: (state: Partial<TState>) => string;
  deserialize?: (str: string) => Partial<TState>;
  encrypt?: (data: string) => string;
  decrypt?: (data: string) => string;

  // Wait this many ms after the last change before writing
  writeDebounce?: number;

  // Callbacks
  onRehydrateStorage?: (state: TState | undefined) => void; // saved state, before migration
  onHydrationComplete?: (state: TState) => void;
  onPersistError?: (error: Error) => void; // read/write errors (default: console.error)
}`;

const storageOptionsCode = `import { createStore, persist, sessionStorage, type StorageLike } from '@oxog/state';

// localStorage (default)
const a = createStore({ count: 0 }).use(persist({ key: 'app' }));

// sessionStorage (cleared when the tab closes) - exported by the package, SSR-safe
const b = createStore({ count: 0 }).use(persist({ key: 'app', storage: sessionStorage }));

// Custom synchronous storage
const memory = new Map<string, string>();
const memoryStorage: StorageLike = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, value),
  removeItem: (key) => void memory.delete(key),
};

const c = createStore({ count: 0 }).use(persist({ key: 'app', storage: memoryStorage }));`;

const partialPersistCode = `import { createStore, persist } from '@oxog/state';

const initialState = {
  user: { name: 'John', token: 'secret' },
  ui: { theme: 'dark', sidebarOpen: true },
  cache: {} as Record<string, unknown>,
};

// Save only some top-level keys
const a = createStore(initialState).use(persist({ key: 'app', whitelist: ['ui'] }));

// ...or compute exactly what is saved
const b = createStore(initialState).use(
  persist({
    key: 'app-user',
    partialize: (state) => ({ user: { name: state.user.name, token: '' } }),
  })
);

// Note: a plugin name can be registered only once per store,
// so a store can have one persist plugin.`;

const migrationCode = `import { createStore, persist } from '@oxog/state';

interface StateV2 {
  count: number;
  items: string[];
}

const store = createStore<StateV2>({
  count: 0,
  items: [],
}).use(
  persist({
    key: 'app',
    version: 2,
    // Called with the saved state and its version when that version is lower than 2
    migrate: (persisted, version) => {
      const old = persisted as Partial<StateV2> & { todos?: string[] };
      if (version < 2) {
        return { count: old.count ?? 0, items: old.todos ?? [] }; // renamed field
      }
      return old as StateV2;
    },
  })
);`;

const serializationCode = `import { createStore, persist } from '@oxog/state';

const store = createStore({
  createdAt: new Date(0),
}).use(
  persist({
    key: 'app',
    // serialize receives the stored envelope ({ state, version })
    serialize: (data) => JSON.stringify(data),
    // Revive ISO date strings into Date objects
    deserialize: (str) =>
      JSON.parse(str, (_key, value) =>
        typeof value === 'string' && /^\\d{4}-\\d{2}-\\d{2}T/.test(value) ? new Date(value) : value
      ),
  })
);`;

const debounceCode = `import { createStore, persist, createMockStorage } from '@oxog/state';

const storage = createMockStorage();
const store = createStore({ count: 0 }).use(
  persist({
    key: 'app',
    storage,
    writeDebounce: 300, // wait 300ms after the last change before saving
  })
);

store.setState({ count: 1 });
store.setState({ count: 2 });
store.setState({ count: 3 });
console.log(storage.getItem('app')); // null - nothing written yet

setTimeout(() => {
  console.log(storage.getItem('app')); // '{"state":{"count":3},"version":0}' - one write
}, 400);`;

export function Persist() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">persist</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Persist state to localStorage or sessionStorage with automatic hydration
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <div className="flex items-center gap-3 p-4 mb-8 bg-muted rounded-lg">
            <Database className="w-8 h-8 text-primary" />
            <div>
              <h3 className="font-semibold mb-1">Automatic Persistence</h3>
              <p className="text-sm text-muted-foreground">
                Saved state is merged into the store when the plugin is installed, and every change is written back.
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="store.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Options</h2>
          <CodeBlock code={optionsCode} language="typescript" filename="types.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8 flex items-center gap-2">
            <HardDrive className="w-6 h-6 text-primary" />
            Storage Options
          </h2>
          <CodeBlock code={storageOptionsCode} language="typescript" filename="storage.ts" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Partial Persistence</h2>
          <p className="text-muted-foreground mb-4">
            Only persist specific parts of your state (top-level keys with <code>whitelist</code>/<code>blacklist</code>, anything with <code>partialize</code>):
          </p>
          <CodeBlock code={partialPersistCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Migrations</h2>
          <p className="text-muted-foreground mb-4">
            Handle schema changes between versions:
          </p>
          <CodeBlock code={migrationCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8">Custom Serialization</h2>
          <p className="text-muted-foreground mb-4">
            Provide <code>serialize</code>/<code>deserialize</code> for values JSON cannot represent:
          </p>
          <CodeBlock code={serializationCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4 mt-8 flex items-center gap-2">
            <Zap className="w-6 h-6 text-primary" />
            Debounced Writes
          </h2>
          <p className="text-muted-foreground mb-4">
            Avoid excessive writes during rapid updates. A write that is still pending when the
            store is destroyed is saved immediately (since v1.3.1):
          </p>
          <CodeBlock code={debounceCode} language="typescript" />

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Good to Know</h4>
            <ul className="space-y-2 text-muted-foreground">
              <li>The plugin adds no methods to the store. To clear saved data, call <code>storage.removeItem(key)</code>.</li>
              <li>Hydration ignores <code>__proto__</code> keys; corrupt saved data is reported through <code>onPersistError</code> (or <code>console.error</code>) instead of throwing.</li>
              <li>Write errors, such as a full storage quota, are reported the same way.</li>
              <li>Nothing is written until the state changes for the first time.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
