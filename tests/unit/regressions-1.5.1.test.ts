/**
 * Regressions (1.5.1):
 * - history undo/redo kept keys added after the restored state;
 * - JSDoc examples imported names that `@oxog/state` does not export.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as pkg from '../../src/index.js';
import { createStore, history } from '../../src/index.js';

describe('history undo/redo restore the recorded state exactly', () => {
  it('removes keys added after the restored state and brings them back on redo', () => {
    const store = createStore<Record<string, unknown>>({ count: 0 }).use(history()) as any;
    store.setState({ extra: 'x' });

    store.undo();
    expect(Object.keys(store.getState())).toEqual(['count']);
    store.redo();
    expect(store.getState()).toEqual({ count: 0, extra: 'x' });
  });

  it('with keys, removes only tracked keys added later', () => {
    const store = createStore<Record<string, unknown>>({ count: 0, temp: '' }).use(
      history({ keys: ['count', 'tag'] })
    ) as any;
    store.setState({ tag: 't', temp: 'typed' });
    store.setState({ other: 1 });

    store.undo();
    expect(store.getState()).toEqual({ count: 0, temp: 'typed', other: 1 });
  });

  it('keeps actions, also ones added after the history plugin', () => {
    const store = (
      createStore({ count: 0, $inc: (s: { count: number }) => ({ count: s.count + 1 }) }) as any
    )
      .use(history())
      .action('dec', (s: { count: number }) => ({ count: s.count - 1 }));
    store.inc();
    store.setState({ added: true });

    store.undo();
    expect(store.getState().count).toBe(1);
    expect('added' in store.getState()).toBe(false);
    expect(typeof store.getState().inc).toBe('function');
    expect(typeof store.getState().dec).toBe('function');
  });
});

describe('JSDoc examples', () => {
  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith('.ts') ? [path] : [];
    });
  }

  it("import only names that '@oxog/state' exports", () => {
    const exported = new Set(Object.keys(pkg));
    const missing: string[] = [];
    for (const file of sourceFiles('src')) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(
        /^\s*\*\s*import\s*\{([^}]*)\}\s*from\s*'@oxog\/state'/gm
      )) {
        for (const raw of (match[1] ?? '').split(',')) {
          const name = raw.replace(/\*/g, '').trim();
          if (name && !name.startsWith('type ') && !exported.has(name))
            missing.push(`${file}: ${name}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
