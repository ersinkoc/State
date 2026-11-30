import { defineConfig } from 'tsup';
import type { Plugin } from 'esbuild';

/**
 * In the IIFE (CDN) bundle React is not bundled: `react` resolves to the
 * global `React` (load React's UMD build first to use the hooks). The core
 * store works without React.
 */
const reactGlobal: Plugin = {
  name: 'react-global',
  setup(build) {
    build.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'react-global' }));
    build.onLoad({ filter: /.*/, namespace: 'react-global' }, () => ({
      contents: 'module.exports = globalThis.React;',
      loader: 'js',
    }));
  },
};

export default defineConfig([
  // Main bundle (ESM + CJS)
  {
    entry: ['src/index.ts'],
    format: ['cjs', 'esm'],
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: true,
    treeshake: true,
    minify: false,
    external: ['react'],
  },
  // IIFE bundle for CDN
  {
    entry: ['src/index.ts'],
    format: ['iife'],
    globalName: 'OxogState',
    outDir: 'dist/iife',
    minify: true,
    esbuildPlugins: [reactGlobal],
  },
]);
