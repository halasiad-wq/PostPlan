import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    env: { JWT_SECRET: 'vitest-only-secret-not-used-anywhere-else-0123456789', NODE_ENV: 'test' },
  },
});
