import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // pdfjs and sharp are native-heavy; forks keep them isolated per file.
    pool: 'forks',
    testTimeout: 30_000,
  },
});
