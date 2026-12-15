import { defineConfig } from 'vitest/config';

// Picked up by `ng test kai-charts` and `ng test demo` (`runnerConfig: true` in angular.json).
// Some specs render every component, and the first test of each file also pays for compiling it:
// on a busy laptop or a CI runner that alone can pass the default 5 s with nothing wrong.
export default defineConfig({
  test: {
    testTimeout: 20_000,
  },
});
