import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
    // Os testes com o motor de verdade levam alguns segundos.
    testTimeout: 60_000,
  },
});
