/**
 * Regressions (1.5.4):
 * - federation.transactionAsync() started while another one was pending silently joined it
 *   (a rollback of the pending one undid the joined one's changes). Behaviour is unchanged,
 *   but development builds now warn once per federation about the overlap.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { createStore, createFederation } from '../../src/index.js';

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
