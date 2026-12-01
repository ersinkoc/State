import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const basicEffectCode = `import { createStore, effects, createEffect } from '@oxog/state';

interface User {
  id: string;
  name: string;
}

const store = createStore({
  userId: null as string | null,
  user: null as User | null,
  loading: false,
  error: null as string | null,
}).use(
  effects({
    effects: [
      // createEffect(name, selector, effect, options?)
      createEffect(
        'fetchUser',
        (state) => state.userId, // when this value changes, the effect runs
        async (userId, _prevUserId, { setState, signal }) => {
          if (!userId) return;

          setState({ loading: true, error: null });

          try {
            const res = await fetch(\`/api/users/\${userId}\`, { signal });
            const user: User = await res.json();
            setState({ user, loading: false });
          } catch (error) {
            // setState of a superseded run is ignored, so no AbortError check is needed
            setState({ error: (error as Error).message, loading: false });
          }
        }
      ),
    ],
  })
);

store.setState({ userId: '42' }); // starts the request`;

const effectOptionsCode = `import { createEffect } from '@oxog/state';

interface SearchState {
  searchQuery: string;
  results: string[];
}

const searchEffect = createEffect(
  'search',
  (state: SearchState) => state.searchQuery,
  async (query, _prevQuery, { setState }) => {
    const results = await searchApi(query);
    setState({ results });
  },
  {
    // Debounce: wait 300ms after the last change before running
    debounce: 300,

    // Also run once with the current value when the plugin is installed
    fireImmediately: true,

    // Custom equality to decide when the value "changed"
    equalityFn: (a, b) => a.toLowerCase() === b.toLowerCase(),
  }
);`;

const effectCleanupCode = `import { createEffect } from '@oxog/state';

interface ChatState {
  roomId: string | null;
  messages: string[];
}

const websocketEffect = createEffect(
  'room',
  (state: ChatState) => state.roomId,
  (roomId, _prevRoomId, { setState, getState }) => {
    if (!roomId) return;

    const ws = new WebSocket(\`wss://api.example.com/rooms/\${roomId}\`);

    ws.onmessage = (event) => {
      const { messages } = getState() as ChatState;
      setState({ messages: [...messages, String(event.data)] });
    };

    // A returned function is called before the next run and when the store is destroyed
    return () => ws.close();
  }
);`;

const multipleEffectsCode = `import { createStore, effects, createEffect } from '@oxog/state';

const store = createStore({
  filters: { category: 'all', sortBy: 'date' },
  products: [] as Product[],
  analytics: { pageViews: 0 },
}).use(
  effects({
    effects: [
      // Fetch products when filters change
      createEffect(
        'fetchProducts',
        (state) => state.filters,
        async (filters, _prev, { setState }) => {
          const products = await fetchProducts(filters);
          setState({ products });
        },
        { debounce: 200 }
      ),

      // Track page views
      createEffect(
        'trackAnalytics',
        (state) => state.analytics.pageViews,
        (pageViews) => {
          sendAnalytics('page_view', { count: pageViews });
        }
      ),
    ],
    // Errors thrown by effects
    onError: (error, effectName) => console.error(effectName, error),
  })
);`;

const effectWithAbortCode = `import { createEffect } from '@oxog/state';

interface SearchState {
  searchTerm: string;
  results: unknown[];
  loading: boolean;
  error: string | null;
}

// Each run gets its own AbortSignal. It is aborted when a newer run starts,
// when cancel() is called, or when the store is destroyed.
const fetchEffect = createEffect(
  'search',
  (state: SearchState) => state.searchTerm,
  async (term, _prev, { setState, signal, isActive }) => {
    setState({ loading: true });

    try {
      const res = await fetch(\`/api/search?q=\${term}\`, { signal });
      const data = await res.json();
      setState({ results: data, loading: false });
    } catch (error) {
      // An aborted request rejects with AbortError; it is not reported as an effect error
      if (!isActive()) return;
      setState({ error: (error as Error).message, loading: false });
    }
  },
  { debounce: 300 }
);`;

export function Effects() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold">Effects</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Reactive side effects with automatic cleanup and abort support
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">What are Effects?</h2>
          <p className="text-muted-foreground mb-4">
            Effects are reactive side effects that run when selected state changes.
            They're perfect for data fetching, subscriptions, and other async operations
            that need to respond to state changes.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <p className="text-muted-foreground mb-4">
            Pass effect definitions to the <code>effects</code> plugin; <code>createEffect</code> builds one.
            The effect function receives the new value, the previous value and a set of utilities
            (<code>getState</code>, <code>setState</code>, <code>isActive</code>, <code>cancel</code>,{' '}
            <code>onlyIfActive</code>, <code>signal</code>):
          </p>
          <CodeBlock code={basicEffectCode} language="typescript" filename="effects.ts" />

          <h2 className="text-2xl font-semibold mb-4">Effect Options</h2>
          <p className="text-muted-foreground mb-4">
            Configure effects with debouncing, immediate execution, and custom equality:
          </p>
          <CodeBlock code={effectOptionsCode} language="typescript" filename="options.ts" />

          <h2 className="text-2xl font-semibold mb-4">Cleanup Functions</h2>
          <p className="text-muted-foreground mb-4">
            Return a function from the effect to clean up before the next run and when the store is destroyed:
          </p>
          <CodeBlock code={effectCleanupCode} language="typescript" filename="cleanup.ts" />

          <h2 className="text-2xl font-semibold mb-4">Multiple Effects</h2>
          <p className="text-muted-foreground mb-4">
            Define multiple effects in a single plugin call (<code>combineEffects</code> builds the same options from several definitions):
          </p>
          <CodeBlock code={multipleEffectsCode} language="typescript" filename="multiple.ts" />

          <h2 className="text-2xl font-semibold mb-4">Abort Controller</h2>
          <p className="text-muted-foreground mb-4">
            Each run has an abort signal for cancelling in-flight requests. When a newer run starts,
            the older run's <code>setState</code> calls are ignored:
          </p>
          <CodeBlock code={effectWithAbortCode} language="typescript" filename="abort.ts" />

          <h2 className="text-2xl font-semibold mb-4">Best Practices</h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-2">
            <li><strong>Use debounce for user input</strong>: Prevent excessive API calls</li>
            <li><strong>Pass the signal to fetch</strong>: Superseded requests are aborted</li>
            <li><strong>Always clean up</strong>: Return a cleanup function that closes connections and clears timers</li>
            <li><strong>Keep effects focused</strong>: One effect per concern</li>
          </ul>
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
            to="/docs/validation"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            Validation
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
