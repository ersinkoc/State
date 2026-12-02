import { oxogConfig } from './eslint.base.mjs';

export default [
  ...oxogConfig({ ignores: ['tests/package/**'] }),
  {
    files: ['src/**/*.ts', 'tests/**/*.{ts,tsx}'],
    rules: {
      // Repo policy kept from 1.x: the public API is generic over arbitrary
      // user state, and `any` is used deliberately at those boundaries
      // (store state, actions, middleware and plugin hooks). The no-unsafe-*
      // rules flag every use of such a value, so they are off with it.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      // Also kept from 1.x: `{}` and `Function` appear in public generic defaults.
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-unsafe-function-type': 'off',
    },
  },
  {
    // Repo policy kept from 1.x: tests create stores/arguments only for their side effects.
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { args: 'none', vars: 'local', varsIgnorePattern: '^(_|store$)' },
      ],
      '@typescript-eslint/no-unused-expressions': 'off',
      // Tests widen literals on purpose (`null as unknown` seeds a field typed later);
      // the rule misreads those casts as no-ops.
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
    },
  },
];
