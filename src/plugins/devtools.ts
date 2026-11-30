/**
 * Devtools plugin - Redux DevTools integration.
 *
 * Connects to Redux DevTools extension for debugging state changes.
 *
 * @example
 * ```typescript
 * import { createStore, devtools } from '@oxog/state';
 *
 * const store = createStore({ count: 0 })
 *   .use(devtools({ name: 'Counter' }));
 * ```
 */

// Global type declarations
declare const window: {
  __REDUX_DEVTOOLS_EXTENSION__?: DevtoolsExtension;
} | undefined;

import type { Plugin, Store } from '../types.js';
import type { DevtoolsOptions } from './types.js';

/**
 * DevTools connection interface.
 */
interface DevtoolsConnection {
  init(state: unknown): void;
  send(action: unknown, state: unknown): void;
  subscribe(callback: (message: any) => void): (() => void) | void;
}

/**
 * DevTools extension interface.
 */
interface DevtoolsExtension {
  connect(options: { name?: string }): DevtoolsConnection;
}

/**
 * Check if DevTools extension is available.
 */
function hasDevtools(): boolean {
  return typeof window !== 'undefined' && !!window.__REDUX_DEVTOOLS_EXTENSION__;
}

/**
 * Get DevTools extension.
 */
function getDevtools(): DevtoolsExtension | null {
  /* c8 ignore next 2 */
  if (typeof window === 'undefined') return null;
  return window.__REDUX_DEVTOOLS_EXTENSION__ || null;
}

/**
 * Create a DevTools plugin.
 *
 * @param options - Plugin options
 * @returns A DevTools plugin
 *
 * @example
 * ```typescript
 * import { devtools } from '@oxog/state';
 *
 * // Basic usage
 * const store = createStore({ count: 0 })
 *   .use(devtools({ name: 'My Store' }));
 *
 * // Disabled in production
 * const store = createStore({ count: 0 })
 *   .use(devtools({
 *     name: 'My Store',
 *     enabled: process.env.NODE_ENV === 'development'
 *   }));
 * ```
 */
export function devtools<TState>(options: DevtoolsOptions = {}): Plugin<TState> {
  const { name = 'OxogState Store', enabled = true, maxAge = 50 } = options;
  let connection: DevtoolsConnection | null = null;
  let unsubscribeStore: (() => void) | null = null;
  let unsubscribeDevtools: (() => void) | null = null;
  // States in DevTools order: index 0 is the state DevTools was initialised
  // with, index n the state after the n-th recorded update.
  let states: TState[] = [];

  return {
    name: 'devtools',
    version: '1.0.0',
    install(store: Store<TState>) {
      // Check if DevTools is available
      if (!enabled || !hasDevtools()) {
        return;
      }

      const extension = getDevtools();
      /* c8 ignore next */
      if (!extension) return;

      // Connect to DevTools
      const conn = extension.connect({ name });
      connection = conn;

      // Initialize with current state
      conn.init(store.getState());
      states = [store.getState()];

      // True while DevTools drives the state (time travel): those changes
      // are not sent back as new actions.
      let applyingFromDevtools = false;
      const apply = (fn: () => void) => {
        applyingFromDevtools = true;
        try {
          fn();
        } finally {
          applyingFromDevtools = false;
        }
      };

      // Subscribe to state changes
      unsubscribeStore = store.subscribe((state, prevState) => {
        if (!connection || applyingFromDevtools) return;

        states.push(state);
        if (states.length > maxAge + 1) {
          states.shift();
        }

        // Send to DevTools
        connection.send({ type: 'UPDATE', prev: prevState }, state);
      });

      // The serialized state DevTools attaches to time-travel messages.
      const parseState = (message: any): Partial<TState> | undefined => {
        if (typeof message.state !== 'string') return undefined;
        try {
          return JSON.parse(message.state) as Partial<TState>;
        } catch {
          return undefined;
        }
      };

      // Subscribe to DevTools messages
      const unsubscribe = conn.subscribe((message: any) => {
        if (message?.type !== 'DISPATCH' || !message.payload) return;

        switch (message.payload.type) {
          case 'JUMP_TO_STATE':
          case 'JUMP_TO_ACTION': {
            // Time travel
            const target = parseState(message) ?? states[message.payload.index];
            if (target !== undefined) {
              apply(() => store.setState(target as any));
            }
            break;
          }
          case 'COMMIT': {
            // Commit current state
            conn.init(store.getState());
            states = [store.getState()];
            break;
          }
          case 'ROLLBACK': {
            // Back to the last committed state
            const target = parseState(message) ?? states[0];
            if (target !== undefined) {
              apply(() => store.setState(target as any));
            }
            conn.init(store.getState());
            states = [store.getState()];
            break;
          }
          case 'RESET': {
            // Reset to initial state
            apply(() => store.reset());
            conn.init(store.getState());
            states = [store.getState()];
            break;
          }
        }
      });
      if (typeof unsubscribe === 'function') {
        unsubscribeDevtools = unsubscribe;
      }
    },
    onDestroy() {
      // Cleanup connection
      unsubscribeStore?.();
      unsubscribeStore = null;
      unsubscribeDevtools?.();
      unsubscribeDevtools = null;
      connection = null;
      states = [];
    },
  };
}
