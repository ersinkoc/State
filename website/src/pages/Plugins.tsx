import { CodeBlock } from '@/components/code/CodeBlock';
import { Puzzle, Zap, Sparkles } from 'lucide-react';

const persistCode = `import { createStore, persist } from '@oxog/state';

const store = createStore({
  user: null as string | null,
  theme: 'light',
}).use(
  persist({
    key: 'app-state',
    storage: localStorage,
    version: 1,
    migrate: (state, version) => {
      // Migration logic for data saved with an older version
      return state as { user: string | null; theme: string };
    },
    partialize: (state) => ({ theme: state.theme }), // Only persist theme
    encrypt: (data) => btoa(data), // Optional transform of the stored string
    decrypt: (data) => atob(data),
    writeDebounce: 100, // Debounce writes (ms)
    onRehydrateStorage: (state) => console.log('Hydrated:', state),
  })
);`;

const historyCode = `import { createStore, history, hasHistory } from '@oxog/state';

const store = createStore({
  count: 0,
  $increment: (state: { count: number }) => ({ count: state.count + 1 }),
}).use(history({ limit: 50 }));

store.increment();

// hasHistory() checks for the plugin and narrows the type
if (hasHistory(store)) {
  store.undo(); // count: 0
  store.redo(); // count: 1
  console.log('Can undo:', store.canUndo()); // true
  console.log('Can redo:', store.canRedo()); // false
}`;

const syncCode = `import { createStore, sync, triggerSync } from '@oxog/state';

const store = createStore({
  todos: [] as string[],
}).use(sync({ channel: 'app-state' }));

// Changes are broadcast automatically; this re-sends the current state
triggerSync(store, 'app-state');`;

const loggerCode = `import { createStore, logger, createLogger } from '@oxog/state';

// Simple logger
const store = createStore({ count: 0 }).use(logger());

// Reusable logger with preset options
const customLogger = createLogger<{ count: number }>({
  collapsed: true,
  diff: true,
  timestamp: true,
  filter: (state) => state.count > 0, // skip changes where this returns false
});

const store2 = createStore({ count: 0 }).use(customLogger({ name: 'Store 2' }));`;

const effectsCode = `import { createStore, effects, createEffect } from '@oxog/state';

const store = createStore({
  userId: null as string | null,
  user: null as { name: string } | null,
  loading: false,
}).use(
  effects({
    effects: [
      // Runs when userId changes
      createEffect(
        'fetchUser',
        (state) => state.userId,
        async (userId, _prev, { setState, signal }) => {
          if (!userId) return;
          setState({ loading: true });

          const res = await fetch(\`/api/users/\${userId}\`, { signal });
          const user = await res.json();

          setState({ user, loading: false }); // ignored if a newer run started
        },
        { debounce: 300 }
      ),
    ],
  })
);`;

const validateCode = `import { createStore, validate, createValidator, combineValidators, type ValidationAPI } from '@oxog/state';
import { z } from 'zod';

// Validator functions
const rules = combineValidators<{ email: string; age: number }>(
  createValidator((s) => s.email.includes('@'), 'Invalid email'),
  createValidator((s) => s.age >= 0 && s.age <= 150, 'Invalid age')
);

const store = createStore({ email: '', age: 0 }).use(
  validate({
    schema: rules,
    on: 'change', // 'change' (default) | 'manual'
    onError: (errors) => console.error('Validation failed:', errors),
  })
);

// Using a Zod schema
const schema = z.object({
  email: z.string().email(),
  age: z.number().min(0).max(150),
});

const zodStore = createStore({ email: '', age: 0 }).use(validate({ schema }));
console.log((zodStore as typeof zodStore & ValidationAPI).validate().valid); // false`;

const customPluginCode = `import { createStore, type Plugin } from '@oxog/state';

function analyticsPlugin<TState>(): Plugin<TState> {
  return {
    name: 'analytics',
    version: '1.0.0',

    install(store) {
      // Called when the plugin is registered with store.use()
      console.log('initial state', store.getState());
    },

    onStateChange(state, prevState) {
      // Called on every state change
      analytics.track('state_changed', { from: prevState, to: state });
    },

    onError(error) {
      // Errors thrown by listeners
      console.error(error);
    },

    onDestroy() {
      // Cleanup when the store is destroyed
    },
  };
}

const store = createStore({ count: 0 }).use(analyticsPlugin());`;

const plugins = [
  {
    name: 'persist',
    description: 'Persist state to localStorage, sessionStorage or custom storage, with versioned migrations and optional encrypt/decrypt hooks',
    code: persistCode,
    isNew: false,
  },
  {
    name: 'history',
    description: 'Undo/redo with a configurable limit',
    code: historyCode,
    isNew: false,
  },
  {
    name: 'sync',
    description: 'Synchronize state across browser tabs using BroadcastChannel',
    code: syncCode,
    isNew: false,
  },
  {
    name: 'logger',
    description: 'Development logging with diff, timestamps, and filtering',
    code: loggerCode,
    isNew: true,
  },
  {
    name: 'effects',
    description: 'Reactive side effects with debounce, cleanup, and abort support',
    code: effectsCode,
    isNew: true,
  },
  {
    name: 'validate',
    description: 'Schema-agnostic validation supporting Zod, Yup, or custom validators',
    code: validateCode,
    isNew: true,
  },
];

export function Plugins() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">Plugins</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Extend functionality with the plugin system
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <p className="text-muted-foreground mb-8">
            @oxog/state includes several built-in plugins to extend the core functionality.
            You can also create your own custom plugins.
          </p>

          <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
            <Zap className="w-6 h-6 text-primary" />
            Built-in Plugins
          </h2>

          <div className="space-y-8 mb-12">
            {plugins.map((plugin) => (
              <div key={plugin.name} className="border border-border rounded-lg p-6 relative">
                {plugin.isNew && (
                  <span className="absolute top-4 right-4 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                    <Sparkles className="w-3 h-3" />
                    New in v1.2
                  </span>
                )}
                <h3 className="text-xl font-semibold mb-2">{plugin.name}</h3>
                <p className="text-muted-foreground mb-4">{plugin.description}</p>
                <CodeBlock code={plugin.code} language="typescript" filename={`${plugin.name}.ts`} />
              </div>
            ))}
          </div>

          <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
            <Puzzle className="w-6 h-6 text-primary" />
            Custom Plugins
          </h2>

          <p className="text-muted-foreground mb-4">
            You can create custom plugins by implementing the Plugin interface:
          </p>

          <CodeBlock code={customPluginCode} language="typescript" filename="custom-plugin.ts" />

          <div className="mt-8 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold mb-2">Plugin Lifecycle</h4>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li><code>install(store, options)</code> - Called when plugin is registered</li>
              <li><code>onInit(store)</code> - Called right after <code>install</code></li>
              <li><code>onStateChange(state, prevState)</code> - Called on state change</li>
              <li><code>onError(error)</code> - Called when a listener throws</li>
              <li><code>onDestroy()</code> - Called when the store is destroyed</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
