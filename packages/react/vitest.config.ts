import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.spec.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
    css: false,
    // Some specs render every component: on a busy laptop or a CI runner the first test of a file
    // can pass the default 5 s with nothing wrong.
    testTimeout: 20_000,
  },
});
