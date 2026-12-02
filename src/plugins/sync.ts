/**
 * Sync plugin - Cross-tab state synchronization.
 *
 * Synchronizes state across browser tabs using BroadcastChannel API.
 * A newly opened tab asks the open tabs for their state instead of
 * broadcasting its initial state; every local change is broadcast.
 *
 * @example
 * ```typescript
 * import { createStore, sync } from '@oxog/state';
 *
 * const store = createStore({ count: 0 })
 *   .use(sync({ channel: 'my-app-state' }));
 *
 * // State changes will sync across all tabs
 * ```
 */

// Global type declarations
declare const BroadcastChannel:
  | {
      prototype: BroadcastChannel;
      new (name: string): BroadcastChannel;
    }
  | undefined;

interface MessageEvent {
  data: any;
  type: string;
  target: EventTarget | null;
  srcElement: EventTarget | null;
  currentTarget: EventTarget | null;
  bubbles: boolean;
  cancelable: boolean;
}

interface BroadcastChannel {
  name: string;
  postMessage(message: any): void;
  close(): void;
  onmessage: ((event: MessageEvent) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
  addEventListener(type: 'message' | 'messageerror', listener: (event: MessageEvent) => void): void;
  removeEventListener(
    type: 'message' | 'messageerror',
    listener: (event: MessageEvent) => void
  ): void;
}

import type { Plugin, Store } from '../types.js';
import type { SyncOptions } from './types.js';

/**
 * Create a sync plugin.
 *
 * @param options - Plugin options
 * @returns A sync plugin
 *
 * @example
 * ```typescript
 * import { sync } from '@oxog/state';
 *
 * // Default channel name
 * const store = createStore({ count: 0 })
 *   .use(sync());
 *
 * // Custom channel name
 * const store = createStore({ count: 0 })
 *   .use(sync({ channel: 'my-app' }));
 * ```
 */
export function sync<TState>(options: SyncOptions = {}): Plugin<TState> {
  const { channel = 'oxog-state' } = options;
  let broadcastChannel: BroadcastChannel | null = null;
  let currentStore: Store<TState> | null = null;
  let unsubscribe: (() => void) | null = null;
  // True while a state received from another tab is applied, so it is not
  // broadcast back (no echo loop).
  let applyingRemote = false;
  // True from the start-up request until this tab has a state shared with
  // the others: the first reply, any state message or a local change.
  let awaitingInitialState = false;

  const post = (message: unknown, errorMessage: string) => {
    if (!broadcastChannel) return;
    try {
      broadcastChannel.postMessage(message);
    } catch (error) {
      console.error(errorMessage, error);
    }
  };

  const applyRemote = (target: Store<TState>, state: unknown) => {
    applyingRemote = true;
    try {
      target.setState(state as any);
    } catch (error) {
      console.error('Error applying sync state:', error);
    } finally {
      applyingRemote = false;
    }
  };

  return {
    name: 'sync',
    version: '1.0.0',
    install(store: Store<TState>) {
      currentStore = store;

      // Check if BroadcastChannel is available
      if (typeof BroadcastChannel === 'undefined') {
        console.warn('BroadcastChannel is not supported in this environment');
        return;
      }

      // Create broadcast channel
      broadcastChannel = new BroadcastChannel(channel);

      // Listen for messages from other tabs
      broadcastChannel.onmessage = (event: MessageEvent) => {
        const target = currentStore;
        if (!target) return;
        const data = event.data;
        const control = controlMessage(data);
        if (control === 'request') {
          // A newly opened tab asks for the current state
          post(
            { [SYNC_MESSAGE]: 'reply', state: toMessage(target.getState()) },
            'Error broadcasting state:'
          );
          return;
        }
        if (control === 'reply') {
          // Only a tab that is still starting up takes a reply; once it has
          // changed or received a state the reply would be stale.
          if (awaitingInitialState) {
            awaitingInitialState = false;
            applyRemote(target, (data as { state: unknown }).state);
          }
          return;
        }
        // A state change from another tab (or triggerSync)
        awaitingInitialState = false;
        applyRemote(target, data);
      };

      // Broadcast local changes to the other tabs
      unsubscribe = store.subscribe((state) => {
        if (!applyingRemote) {
          awaitingInitialState = false;
          post(toMessage(state), 'Error broadcasting state:');
        }
      });
    },

    onInit() {
      // A new tab does not broadcast its initial state (that would overwrite
      // the other tabs); it asks the open tabs for theirs instead.
      if (currentStore && broadcastChannel) {
        awaitingInitialState = true;
        post({ [SYNC_MESSAGE]: 'request' }, 'Error requesting state:');
      }
    },

    onDestroy() {
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
      // Close the broadcast channel
      if (broadcastChannel) {
        broadcastChannel.onmessage = null;
        broadcastChannel.close();
        broadcastChannel = null;
      }
      currentStore = null;
    },
  };
}

/** Key that marks the plugin's own control messages (state request/reply). */
const SYNC_MESSAGE = '__oxogStateSync';

function controlMessage(data: unknown): 'request' | 'reply' | null {
  if (data === null || typeof data !== 'object') return null;
  const kind = (data as Record<string, unknown>)[SYNC_MESSAGE];
  return kind === 'request' || kind === 'reply' ? kind : null;
}

/**
 * The data part of a state: functions (bound actions) cannot be cloned by
 * `postMessage` and are left out.
 */
function toMessage<TState>(state: TState): unknown {
  if (state === null || typeof state !== 'object') return state;
  const data: Record<string, unknown> = {};
  for (const key of Object.keys(state)) {
    const value = (state as Record<string, unknown>)[key];
    if (typeof value !== 'function') {
      data[key] = value;
    }
  }
  return data;
}

/**
 * Manually trigger a sync broadcast.
 *
 * @param store - The store to sync
 * @param channel - The channel to broadcast on
 *
 * @example
 * ```typescript
 * import { createStore, sync, triggerSync } from '@oxog/state';
 *
 * const store = createStore({ count: 0 })
 *   .use(sync({ channel: 'my-app' }));
 *
 * // Manually trigger sync
 * triggerSync(store, 'my-app');
 * ```
 */
export function triggerSync<TState>(store: Store<TState>, channel = 'oxog-state'): void {
  if (typeof BroadcastChannel === 'undefined') {
    console.warn('BroadcastChannel is not supported in this environment');
    return;
  }

  const broadcastChannel = new BroadcastChannel(channel);
  broadcastChannel.postMessage(toMessage(store.getState()));
  broadcastChannel.close();
}
