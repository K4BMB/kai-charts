import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    // `styles.spec.ts` reads the stylesheets as text (`?raw`); Vitest blanks any CSS it does not
    // process, so the core styles are let through.
    css: { include: [/[\\/]styles[\\/][\w-]+\.css/] },
  },
});
