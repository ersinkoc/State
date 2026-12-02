// CommonJS consumers and the IIFE (CDN) build of the installed package.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { createStore, batch } = require('@oxog/state');

const store = createStore({ count: 0, $inc: (s) => ({ count: s.count + 1 }) });
let calls = 0;
store.subscribe(() => calls++);
batch(() => {
  store.inc();
  store.getState().inc();
});
assert.equal(store.getState().count, 2);
assert.equal(calls, 1);

// The global build loads without React, `process` or `require`.
const iife = path.join(
  path.dirname(require.resolve('@oxog/state/package.json')),
  'dist/iife/index.global.js'
);
const context = vm.createContext({ console });
vm.runInContext(fs.readFileSync(iife, 'utf8'), context);
const globalStore = context.OxogState.createStore({ n: 1 }, { double: (s) => ({ n: s.n * 2 }) });
globalStore.double();
assert.equal(globalStore.getState().n, 2);

console.log('CJS + IIFE smoke ok');
