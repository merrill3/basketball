import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the built game runs from any folder or static host.
  base: './',
  build: {
    target: 'es2022',
    // The title already shows the whole court, so nothing in it could load later.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 120_000,
  },
});
