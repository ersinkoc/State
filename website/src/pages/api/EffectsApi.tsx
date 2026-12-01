import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const signatureCode = `function effects<TState>(options: EffectsOptions<TState>): Plugin<TState>

interface EffectsOptions<TState> {
  effects: EffectDefinition<TState, any>[];
  onError?: (error: Error, effectName?: string) => void; // default: console.error
}

interface EffectDefinition<TState, TSelected> {
  selector: (state: TState) => TSelected;
  effect: EffectFn<TSelected>;
  equalityFn?: (a: TSelected, b: TSelected) => boolean;
  fireImmediately?: boolean;
  debounce?: number;
  name?: string;
}

type EffectFn<T> = (
  value: T,
  prevValue: T,
  utils: EffectUtils
) => void | (() => void) | Promise<void | (() => void)>;

interface EffectUtils {
  getState: () => unknown;
  setState: (partial: any) => void;
  isActive: () => boolean;
  cancel: () => void;
  onlyIfActive: <T>(fn: () => T) => T | undefined;
  signal: AbortSignal;
}

// Helpers
function createEffect(name, selector, effect, options?): EffectDefinition
function createSimpleEffect(effect: (state, prevState, utils) => void | (() => void), options?): EffectDefinition
function createDebouncedEffect(delay, selector, effect, options?): EffectDefinition
function combineEffects(...definitions: EffectDefinition[]): EffectsOptions`;

const basicUsageCode = `import { createStore, effects, createEffect } from '@oxog/state';

const store = createStore({
  searchTerm: '',
  results: [] as string[],
  loading: false,
}).use(
  effects({
    effects: [
      createEffect(
        'search',
        (state) => state.searchTerm,
        async (term, _prevTerm, { setState, signal }) => {
          if (!term) {
            setState({ results: [] });
            return;
          }
          setState({ loading: true });
          const res = await fetch(\`/api/search?q=\${term}\`, { signal });
          const results: string[] = await res.json();
          setState({ results, loading: false });
        },
        { debounce: 300 }
      ),
    ],
  })
);`;

const effectContextCode = `import { createEffect } from '@oxog/state';

createEffect(
  'load',
  (state: { value: string; loading: boolean }) => state.value,
  async (value, prevValue, utils) => {
    // setState - update store state (ignored once this run is inactive)
    utils.setState({ loading: true });

    // getState - read current state
    const current = utils.getState();

    // signal - aborted when a newer run starts, on cancel() or on destroy
    await fetch(\`/api?value=\${value}\`, { signal: utils.signal });

    // isActive / onlyIfActive - check whether this run is still the current one
    utils.onlyIfActive(() => utils.setState({ loading: false }));

    // Return a cleanup function (optional)
    return () => console.log('cleaned up', prevValue, current);
  }
);`;

const cleanupCode = `import { createEffect } from '@oxog/state';

const websocketEffect = createEffect(
  'socket',
  (state: { roomId: string }) => state.roomId,
  (roomId) => {
    const ws = new WebSocket(\`wss://api.example.com/\${roomId}\`);

    ws.onmessage = (e) => {
      console.log(e.data);
    };

    // The returned function runs before the next effect execution
    // and when the store is destroyed
    return () => ws.close();
  }
);`;

const optionsCode = `import { createEffect } from '@oxog/state';

createEffect(
  'query',
  (state: { query: string }) => state.query,
  async (query, _prev, { setState }) => {
    // Effect implementation
  },
  {
    // Wait 300ms after the last change before running
    debounce: 300,

    // Also run once with the current value when the plugin is installed
    fireImmediately: true,

    // Custom equality check for the selector result
    equalityFn: (a, b) => a.toLowerCase() === b.toLowerCase(),
  }
);`;

export function EffectsApi() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold font-mono">effects</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Reactive side effects plugin with debounce, cleanup, and abort support
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Signature</h2>
          <CodeBlock code={signatureCode} language="typescript" />

          <h2 className="text-2xl font-semibold mb-4">Description</h2>
          <p className="text-muted-foreground mb-4">
            The <code>effects</code> plugin enables reactive side effects that run
            when a selected value changes. When the value changes again, the previous run becomes
            inactive: its <code>signal</code> is aborted, <code>isActive()</code> returns{' '}
            <code>false</code> and its <code>setState</code> calls are ignored. Cleanups and pending
            debounced runs are cleaned up when the store is destroyed.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Basic Usage</h2>
          <CodeBlock code={basicUsageCode} language="typescript" filename="search.ts" />

          <h2 className="text-2xl font-semibold mb-4">Effect Utilities</h2>
          <p className="text-muted-foreground mb-4">
            The effect function receives the new value, the previous value and a utilities object:
          </p>
          <CodeBlock code={effectContextCode} language="typescript" filename="context.ts" />

          <h2 className="text-2xl font-semibold mb-4">Utility Properties</h2>
          <table className="w-full text-left border-collapse mb-8">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-4">Property</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>setState</code></td>
                <td className="py-2 pr-4"><code>function</code></td>
                <td className="py-2">Update store state</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>getState</code></td>
                <td className="py-2 pr-4"><code>function</code></td>
                <td className="py-2">Read current state</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>signal</code></td>
                <td className="py-2 pr-4"><code>AbortSignal</code></td>
                <td className="py-2">For cancelling async operations</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>isActive</code></td>
                <td className="py-2 pr-4"><code>() =&gt; boolean</code></td>
                <td className="py-2">Whether this run is still the current one</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>cancel</code></td>
                <td className="py-2 pr-4"><code>() =&gt; void</code></td>
                <td className="py-2">Deactivate this run and abort its signal</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>onlyIfActive</code></td>
                <td className="py-2 pr-4"><code>(fn) =&gt; T | undefined</code></td>
                <td className="py-2">Call <code>fn</code> only if this run is active</td>
              </tr>
            </tbody>
          </table>

          <h2 className="text-2xl font-semibold mb-4">Cleanup</h2>
          <p className="text-muted-foreground mb-4">
            Return a function from the effect to clean up resources:
          </p>
          <CodeBlock code={cleanupCode} language="typescript" filename="cleanup.ts" />

          <h2 className="text-2xl font-semibold mb-4">Options</h2>
          <CodeBlock code={optionsCode} language="typescript" filename="options.ts" />

          <h2 className="text-2xl font-semibold mb-4">Effect Options</h2>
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
                <td className="py-2 pr-4"><code>debounce</code></td>
                <td className="py-2 pr-4"><code>number</code></td>
                <td className="py-2 pr-4"><code>0</code></td>
                <td className="py-2">Debounce delay in ms</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>fireImmediately</code></td>
                <td className="py-2 pr-4"><code>boolean</code></td>
                <td className="py-2 pr-4"><code>false</code></td>
                <td className="py-2">Also run once when the plugin is installed</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2 pr-4"><code>equalityFn</code></td>
                <td className="py-2 pr-4"><code>function</code></td>
                <td className="py-2 pr-4">shallow equality</td>
                <td className="py-2">Decides whether the selected value changed</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/api/logger"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            logger
          </Link>
          <Link
            to="/api/validate"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            validate
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
