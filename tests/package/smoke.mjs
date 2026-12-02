// Runs against the installed package archive (see scripts/check-package.mjs).
import assert from 'node:assert/strict';
import * as api from '@oxog/state';
import { createRequire } from 'node:module';

const pkg = createRequire(import.meta.url)('@oxog/state/package.json');

const { createStore, batch, persist, createMockStorage, produce, effects, createEffect } = api;

assert.match(pkg.version, /^\d+\.\d+\.\d+/);

// README quick start: actions on the store and on the state
const store = createStore(
  { count: 0 },
  {
    increment: (state) => ({ count: state.count + 1 }),
    incrementBy: (state, by) => ({ count: state.count + by }),
  }
);
const seen = [];
store.subscribe((state) => seen.push(state.count));
store.getState().increment();
store.incrementBy(5);
assert.equal(store.getState().count, 6);
assert.deepEqual(seen, [1, 6]);

// Inline $ actions
const inline = createStore({ n: 0, $inc: (s) => ({ n: s.n + 1 }) });
inline.inc();
inline.getState().inc();
assert.equal(inline.getState().n, 2);

// batch: one notification
let notifications = 0;
const batched = createStore({ a: 0, b: 0 });
batched.subscribe(() => notifications++);
batch(() => {
  batched.setState({ a: 1 });
  batched.setState({ b: 2 });
});
assert.equal(notifications, 1);

// persist: hydration ignores __proto__, corrupt data does not throw
const storage = createMockStorage();
storage.setItem('k', '{"state":{"__proto__":{"admin":true},"count":3},"version":0}');
const persisted = createStore({ count: 0 }).use(persist({ key: 'k', storage }));
assert.equal(persisted.getState().count, 3);
assert.equal(persisted.getState().admin, undefined);
storage.setItem('bad', '{not json');
const errors = [];
createStore({ count: 0 }).use(
  persist({ key: 'bad', storage, onPersistError: (e) => errors.push(e) })
);
assert.equal(errors.length, 1);

// produce keeps the base intact
const base = { user: { name: 'a' }, list: [1] };
const next = produce(base, (draft) => {
  draft.user.name = 'b';
  draft.list.push(2);
});
assert.deepEqual(base, { user: { name: 'a' }, list: [1] });
assert.deepEqual(next, { user: { name: 'b' }, list: [1, 2] });

// effects: a superseded async run cannot overwrite a newer result
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const search = createStore({ q: '', r: '' }).use(
  effects({
    effects: [
      createEffect(
        'search',
        (s) => s.q,
        async (q, _prev, { setState }) => {
          await sleep(q === 'slow' ? 40 : 5);
          setState({ r: q });
        }
      ),
    ],
  })
);
search.setState({ q: 'slow' });
search.setState({ q: 'fast' });
await sleep(80);
assert.equal(search.getState().r, 'fast');
search.destroy();

console.log('ESM smoke ok');
