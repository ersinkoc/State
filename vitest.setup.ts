/**
 * Vitest setup file for React testing.
 */

import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';

// Node 25+ ships its own Web Storage globals. They shadow jsdom's (and read as
// undefined without --localstorage-file), so give the tests jsdom's storages.
const dom = (globalThis as { jsdom?: { window: Record<string, unknown> } }).jsdom?.window;
for (const name of ['localStorage', 'sessionStorage'] as const) {
  if (dom && globalThis[name] !== dom[name]) {
    Object.defineProperty(globalThis, name, {
      value: dom[name],
      configurable: true,
      writable: true,
    });
  }
}

// Extend Vitest's expect with jest-dom matchers
expect.extend(matchers);

// Cleanup after each test
afterEach(() => {
  cleanup();
});
