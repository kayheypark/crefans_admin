import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import {defineConfig, globalIgnores} from 'eslint/config';

// Next 16 removed `next lint`; same rules as the former .eslintrc.json, run with the ESLint CLI (`npm run lint`, src/lib like next lint).
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    rules: {
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-vars': 'warn',
      // React Compiler rules new in eslint-config-next 16 (react-hooks v7) flag 18 existing cases; warn until reviewed (2026-12-11).
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/immutability': 'warn',
    },
  },
  globalIgnores(['.next/**', '.next-*/**', 'out/**', 'build/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**']),
]);
