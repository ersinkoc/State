/**
 * Regressions (1.5.5):
 * - async subscribers, selector listeners, computed / federation listeners and plugin
 *   hooks (onStateChange, onError) that rejected escaped as unhandled rejections; they are
 *   now reported like a synchronous throw.
 * - federation.transaction() nested in another transaction accepted an async callback
 *   (a top-level transaction() rejects it), and the callback's rejection was unhandled in
 *   both cases.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { createStore, createFederation, computed } from '../../src/index.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 20));
const boom = async (): Promise<void> => {
  throw new Error('boom');
};

function trackUnhandled() {
  const reasons: unknown[] = [];
  const probe = (reason: unknown) => reasons.push(reason);
  process.on('unhandledRejection', probe);
  return { reasons, stop: () => process.off('unhandledRejection', probe) };
}

let unhandled: ReturnType<typeof trackUnhandled> | undefined;
afterEach(() => {
  unhandled?.stop();
  vi.restoreAllMocks();
});

describe('async callbacks that reject', () => {
  it('are reported like synchronous throws', async () => {
    unhandled = trackUnhandled();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = createStore({ count: 0 });
    const pluginErrors: unknown[] = [];
    store.use({
      name: 'watcher',
      version: '1.0.0',
      install() {},
      onError: (error) => pluginErrors.push(error),
      // eslint-disable-next-line @typescript-eslint/no-misused-promises -- async on purpose
      onStateChange: boom,
    });
    store.subscribe(boom);
    store.subscribe((state) => state.count, boom);
    computed(store, (state) => state.count).subscribe(boom);
    createFederation({ store }).subscribe(boom);

    store.setState({ count: 1 });
    await flush();

    expect(unhandled.reasons).toEqual([]);
    // the two store listeners go to the error channel (plugin onError)
    expect(pluginErrors).toHaveLength(2);
    const messages = log.mock.calls.map((call) => String(call[0]));
    expect(messages).toContain('Error in watcher onStateChange:');
    expect(messages).toContain('Computed listener error:');
    expect(messages).toContain('Federation listener error:');
    store.destroy();
  });
});

describe('federation.transaction() with an async callback', () => {
  it('is rejected when nested, and the outer transaction rolls back', async () => {
    unhandled = trackUnhandled();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = createStore({ value: 0 });
    const federation = createFederation({ a });

    expect(() =>
      federation.transaction(({ a }) => {
        a.setState({ value: 1 });
        federation.transaction(async () => {
          throw new Error('inner');
        });
      })
    ).toThrow('Async operations in transaction() are not supported');
    await flush();

    expect(a.getState().value).toBe(0);
    expect(unhandled.reasons).toEqual([]);
    expect(log).toHaveBeenCalledWith(
      '[federation] Async transaction() callback failed:',
      expect.any(Error)
    );
  });

  it('logs the rejection of a top-level async callback instead of leaving it unhandled', async () => {
    unhandled = trackUnhandled();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const federation = createFederation({ a: createStore({ value: 0 }) });

    expect(() =>
      federation.transaction(async () => {
        throw new Error('top');
      })
    ).toThrow('Async operations in transaction() are not supported');
    await flush();

    expect(unhandled.reasons).toEqual([]);
  });
});
