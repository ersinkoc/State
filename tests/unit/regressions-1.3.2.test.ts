/**
 * Regression (1.3.2): `setState` with a value that is not an object.
 *
 * Up to 1.3.1 a string or array was spread into the state as index keys
 * (`setState('x')` → `{ 0: 'x', ... }`) and a number or boolean was dropped
 * while subscribers were still notified. Such updates now throw a
 * `StoreError` with code `INVALID_STATE_UPDATE` and leave the state alone;
 * `null` / `undefined` remain a silent no-op.
 */
import { describe, it, expect, vi } from 'vitest';
import { createStore, StoreError, StoreErrorCode } from '../../src/index.js';

const invalid: Array<[string, unknown]> = [
  ['a string', 'x'],
  ['an array', [1, 2]],
  ['a number', 42],
  ['a boolean', true],
];

describe('setState with a non-object update', () => {
  for (const [label, value] of invalid) {
    it(`throws INVALID_STATE_UPDATE for ${label} and keeps state and subscribers untouched`, () => {
      const store = createStore({ count: 0 });
      const listener = vi.fn();
      store.subscribe(listener);
      for (const update of [value, () => value]) {
        let error: unknown;
        try {
          store.setState(update as never);
        } catch (e) {
          error = e;
        }
        expect(error).toBeInstanceOf(StoreError);
        expect((error as StoreError).code).toBe(StoreErrorCode.INVALID_STATE_UPDATE);
      }
      expect(store.getState()).toEqual({ count: 0 });
      expect(listener).not.toHaveBeenCalled();
    });
  }

  it('still ignores null / undefined without notifying', () => {
    const store = createStore({ count: 0 });
    const listener = vi.fn();
    store.subscribe(listener);
    store.setState(null as never);
    store.setState(undefined as never);
    store.setState(() => undefined as never);
    expect(store.getState()).toEqual({ count: 0 });
    expect(listener).not.toHaveBeenCalled();
  });

  it('still applies object updates and inline actions returning objects', () => {
    const store = createStore({
      count: 0,
      $inc: (s: { count: number }) => ({ count: s.count + 1 }),
    });
    store.setState({ count: 5 });
    store.inc();
    expect(store.getState().count).toBe(6);
  });
});
