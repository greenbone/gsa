import {defineConfig} from 'vitest/config';

// Suricatoos: `vitest run` exits 1 on any unhandled error, even when every test
// passes. One kind is let through, and only it: the timer that a Mantine Transition
// leaves behind (closed in the frame that opened it), which fires after the test
// file ended and the jsdom window is gone. The reason, and what must still be
// reported, is in src/web/testing/__tests__/unhandled-errors.test.ts.
const isMantineTransitionAfterTeardown = (error: {
  name?: string;
  message?: string;
  stack?: string;
}) =>
  error.name === 'ReferenceError' &&
  error.message === 'window is not defined' &&
  /@mantine\/core\/esm\/components\/Transition\/use-transition\.mjs/.test(
    error.stack ?? '',
  );

export default defineConfig({
  test: {
    onUnhandledError: error =>
      isMantineTransitionAfterTeardown(error) ? false : undefined,
    projects: [
      {
        extends: './vite.config.ts',
        test: {
          name: 'web',
          environment: 'jsdom',
          setupFiles: './src/web/setup-tests.ts',
          include: [
            'src/web/**/*.{test,spec}.?(c|m)[jt]s?(x)',
            'src/web/**/__tests__/*.?(c|m)[jt]s?(x)',
          ],
          exclude: ['src/web/store/**'],
          css: {
            modules: {
              classNameStrategy: 'non-scoped',
            },
          },
        },
      },
      {
        extends: './vite.config.ts',
        test: {
          name: 'gmp',
          environment: 'node',
          setupFiles: './src/gmp/setup-tests.ts',
          include: [
            'src/gmp/**/*.{test,spec}.?(c|m)[jt]s?(x)',
            'src/gmp/**/__tests__/*.?(c|m)[jt]s?(x)',
            'src/__tests__/*.?(c|m)[jt]s?(x)',
          ],
        },
      },
      {
        extends: './vite.config.ts',
        test: {
          name: 'store',
          environment: 'node',
          include: [
            'src/web/store/**/*.{test,spec}.?(c|m)[jt]s?(x)',
            'src/web/store/**/__tests__/*.?(c|m)[jt]s?(x)',
          ],
        },
      },
    ],
  },
});
