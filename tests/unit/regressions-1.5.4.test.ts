/**
 * Regressions (1.5.4):
 * - federation.transactionAsync() started while another one was pending silently joined it
 *   (a rollback of the pending one undid the joined one's changes). Behaviour is unchanged,
 *   but development builds now warn once per federation about the overlap.
 * - federation.transaction() (sync) called while a transactionAsync() was pending joined it
 *   the same way, without the warning. It now triggers the same one-time warning.
 * - persist() with an async storage: a rejected setItem() promise escaped as an unhandled
 *   rejection instead of reaching onPersistError.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { createStore, createFederation, persist } from '../../src/index.js';

function setup() {
  const a = createStore({ value: 'a0' });
  const b = createStore({ value: 'b0' });
  return { a, b, federation: createFederation({ a, b }) };
}

async function overlap(federation: ReturnType<typeof setup>['federation'], fail: boolean) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const first = federation.transactionAsync(async (stores) => {
    stores.a.setState({ value: 'a1' });
    await gate;
    if (fail) throw new Error('first failed');
  });
  await federation.transactionAsync(async (stores) => stores.b.setState({ value: 'b1' }));
  release();
  await first.catch(() => {});
}

describe('overlapping transactionAsync() calls', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('warn once per federation, without changing the rollback behaviour', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { b, federation } = setup();

    await overlap(federation, true);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain(
      'transactionAsync() started while another transactionAsync()'
    );
    // The rollback of the first transaction still undoes the joined one.
    expect(b.getState().value).toBe('b0');

    await overlap(federation, false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('do not warn for sequential or directly nested transactions', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { a, b, federation } = setup();

    await federation.transactionAsync(async (stores) => stores.a.setState({ value: 'a1' }));
    await federation
      .transactionAsync(async () => {
        throw new Error('fail');
      })
      .catch(() => {});
    await federation.transactionAsync(async (stores) => {
      stores.a.setState({ value: 'a2' });
      await federation.transactionAsync(async (s) => s.b.setState({ value: 'b2' }));
    });

    expect(a.getState().value).toBe('a2');
    expect(b.getState().value).toBe('b2');
    expect(warn).not.toHaveBeenCalled();
  });

  it('do not warn in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await overlap(setup().federation, true);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('transaction() while a transactionAsync() is pending', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  async function syncDuringAsync(federation: ReturnType<typeof setup>['federation']) {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const pending = federation.transactionAsync(async (stores) => {
      stores.a.setState({ value: 'a1' });
      await gate;
      throw new Error('async failed');
    });
    federation.transaction((stores) => stores.b.setState({ value: 'b1' }));
    release();
    await pending.catch(() => {});
  }

  it('warns once per federation, without changing the rollback behaviour', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { b, federation } = setup();

    await syncDuringAsync(federation);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain(
      'transaction() started while a transactionAsync()'
    );
    // The rollback of the async transaction still undoes the joined sync one.
    expect(b.getState().value).toBe('b0');

    // One warning per federation, shared with overlapping transactionAsync() calls.
    await syncDuringAsync(federation);
    await overlap(federation, true);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does not warn for nested or sequential sync transactions', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { a, b, federation } = setup();

    await federation.transactionAsync(async () => {
      federation.transaction((stores) => stores.a.setState({ value: 'a1' }));
    });
    federation.transaction((stores) => {
      federation.transaction((s) => s.b.setState({ value: 'b1' }));
    });

    expect(a.getState().value).toBe('a1');
    expect(b.getState().value).toBe('b1');
    expect(warn).not.toHaveBeenCalled();
  });

  it('does not warn in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await syncDuringAsync(setup().federation);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('persist() with an async storage', () => {
  it('reports a rejected setItem() through onPersistError, not as an unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const probe = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', probe);
    try {
      const errors: Error[] = [];
      const store = createStore({ count: 0 }).use(
        persist({
          key: 'k',
          storage: {
            getItem: () => null,
            // An async storage (TypeScript accepts it where `void` is expected).
            // eslint-disable-next-line @typescript-eslint/no-misused-promises
            setItem: () => Promise.reject(new Error('quota exceeded')),
            removeItem: () => {},
          },
          onPersistError: (error) => errors.push(error),
        })
      );
      store.setState({ count: 1 });
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(errors.map((error) => error.message)).toEqual(['quota exceeded']);
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', probe);
    }
  });
});
