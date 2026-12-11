import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // All e2e files share one real database: run them one after another so one file's
    // data (e.g. the session store sweeping expired sessions) can't disturb another's.
    fileParallelism: false,
  },
});
