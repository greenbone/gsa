import {availableParallelism} from 'node:os';
import {defineConfig} from 'vitest/config';

// Cap concurrency to keep jsdom page tests within Vitest's default timeout.
const maxWorkers = Math.min(6, Math.max(availableParallelism() - 1, 1));

export default defineConfig({
  test: {
    maxWorkers,
    projects: [
      {
        extends: './vite.config.ts',
        optimizeDeps: {
          rolldownOptions: {
            plugins: [
              {
                // Optimized modules run in Node and cannot import CSS.
                name: 'vitest-optimizer-css-stub',
                resolveId: {
                  filter: {id: /\.css$/},
                  handler: id => `\0vitest-css:${id}`,
                },
                load: {
                  filter: {id: /^\0vitest-css:/},
                  handler: id =>
                    id.endsWith('.module.css')
                      ? 'export default new Proxy(Object.create(null), {get: (_, name) => name});'
                      : 'export default "";',
                },
              },
            ],
          },
        },
        test: {
          name: 'web',
          environment: 'jsdom',
          pool: 'vmForks',
          maxWorkers,
          setupFiles: './src/web/setup-tests.ts',
          include: [
            'src/web/**/*.{test,spec}.?(c|m)[jt]s?(x)',
            'src/web/**/__tests__/*.?(c|m)[jt]s?(x)',
          ],
          exclude: ['src/web/store/**'],
          css: false,
          deps: {
            optimizer: {
              client: {
                enabled: true,
                // Mantine portals and Testing Library share the React DOM renderer.
                exclude: ['react-dom'],
                include: [
                  '@greenbone/ui-lib',
                  '@mantine/core',
                  '@mantine/notifications',
                  '@reduxjs/toolkit',
                  '@tanstack/react-query',
                  'lucide-react',
                  'react-redux',
                  'react-router',
                ],
              },
            },
          },
        },
      },
      {
        extends: './vite.config.ts',
        test: {
          name: 'gmp',
          environment: 'node',
          pool: 'forks',
          isolate: false,
          maxWorkers,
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
          pool: 'forks',
          isolate: false,
          maxWorkers,
          include: [
            'src/web/store/**/*.{test,spec}.?(c|m)[jt]s?(x)',
            'src/web/store/**/__tests__/*.?(c|m)[jt]s?(x)',
          ],
        },
      },
    ],
  },
});
