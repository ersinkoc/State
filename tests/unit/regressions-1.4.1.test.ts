/**
 * Regressions (1.4.1):
 * - a nested `batch()` that threw flushed the outer batch early;
 * - `merge()` (and persist hydration through it) accepted a primitive or array
 *   and replaced the state or added index keys;
 * - `history({ keys })` undo/redo reverted the keys it does not track.
 */
import { describe, it, expect, vi } from 'vitest';
import {
  batch,
  createStore,
  history,
  persist,
  StoreError,
  StoreErrorCode,
} from '../../src/index.js';

function memoryStorage(value: string) {
  const data = new Map<string, string>([['k', value]]);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, v: string) => void data.set(key, v),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe('batch() with a nested batch that throws', () => {
  it('notifies once, after the outer batch, when the inner error is caught', () => {
    const store = createStore({ a: 0, b: 0, c: 0 });
    const seen: unknown[] = [];
    store.subscribe((state) => seen.push({ ...state }));

    batch(() => {
      store.setState({ a: 1 });
      try {
        batch(() => {
          store.setState({ b: 1 });
          throw new Error('inner');
        });
      } catch {
        // handled inside the outer batch
      }
      store.setState({ c: 1 });
    });

    expect(seen).toEqual([{ a: 1, b: 1, c: 1 }]);
  });

  it('still notifies once when the error leaves the outermost batch', () => {
    const store = createStore({ n: 0 });
    const seen: number[] = [];
    store.subscribe((state) => seen.push(state.n));

    expect(() =>
      batch(() => {
        store.setState({ n: 1 });
        batch(() => {
          store.setState({ n: 2 });
          throw new Error('x');
        });
      })
    ).toThrow('x');
    store.setState({ n: 3 });

    expect(seen).toEqual([2, 3]);
  });
});

describe('merge() with something other than an object', () => {
  it('throws INVALID_STATE_UPDATE and keeps state and subscribers untouched', () => {
    const store = createStore({ count: 0 });
    const listener = vi.fn();
    store.subscribe(listener);
    for (const bad of ['x', 5, true, [1, 2]]) {
      let error: unknown;
      try {
        store.merge(bad as never);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(StoreError);
      expect((error as StoreError).code).toBe(StoreErrorCode.INVALID_STATE_UPDATE);
    }
    store.merge(null as never);
    store.merge(undefined as never);
    expect(store.getState()).toEqual({ count: 0 });
    expect(listener).not.toHaveBeenCalled();
  });

  it('persist reports non-object stored data as corrupt and keeps the state', () => {
    for (const raw of ['42', '"str"', '[1,2]', '{"state":7,"version":0}']) {
      const onPersistError = vi.fn();
      const store = createStore({ count: 0, name: 'x' }).use(
        persist({ key: 'k', storage: memoryStorage(raw), onPersistError })
      );
      expect(store.getState()).toEqual({ count: 0, name: 'x' });
      expect(onPersistError).toHaveBeenCalledTimes(1);
    }
  });
});

describe('history({ keys }) undo/redo', () => {
  it('restores only the tracked keys', () => {
    const store = createStore({ count: 0, temp: '' }).use(history({ keys: ['count'] })) as any;
    store.setState({ count: 1 });
    store.setState({ temp: 'typed' });

    store.undo();
    expect(store.getState()).toMatchObject({ count: 0, temp: 'typed' });

    store.setState({ temp: 'more' });
    store.redo();
    expect(store.getState()).toMatchObject({ count: 1, temp: 'more' });
  });
});
