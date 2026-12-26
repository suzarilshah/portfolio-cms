import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    // Scoped to tests/ so the node:test suite in scripts/ keeps its own runner.
    include: ['tests/**/*.test.{ts,tsx}'],
  },
  // tsconfig keeps JSX for Next to compile, so the tests must compile it here.
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname),
    },
  },
});
