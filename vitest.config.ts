import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: [
        // type-only modules
        'src/plugins/types.ts',
        'src/types.ts',
      ],
      thresholds: {
        lines: 95,
        functions: 92,
        branches: 93,
        statements: 95,
      },
    },
  },
});
