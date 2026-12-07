import {ColorSchemeScript} from '@mantine/core';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {defineConfig} from 'vite';
import checker from 'vite-plugin-checker';
import svgrPlugin from 'vite-plugin-svgr';
import {DEFAULT_COLOR_SCHEME} from './src/web/utils/color-scheme.ts';

const projectRootDir = import.meta.dirname;

// https://vitejs.dev/config/
export default defineConfig({
  define: {
    global: 'window',
    // avoid "You are loading @emotion/react when it is already loaded" warnings during tests
    // https://github.com/emotion-js/emotion/discussions/2795#discussioncomment-7885638
    vi: {},
  },
  plugins: [
    {
      name: 'gsa-color-scheme-script',
      transformIndexHtml(html) {
        return html.replace('<!-- color-scheme-script -->', () =>
          renderToStaticMarkup(
            createElement(ColorSchemeScript, {
              defaultColorScheme: DEFAULT_COLOR_SCHEME,
            }),
          ),
        );
      },
    },
    react({include: /\.(mdx|js|jsx|ts|tsx)$/}),
    checker({
      typescript: {
        tsconfigPath: './tsconfig.json',
      },
    }),
    svgrPlugin({
      svgrOptions: {
        // https://react-svgr.com/docs/options/
        icon: true,
      },
      include: ['**/*.svg?react', '**/*.svg'],
    }),
  ],
  resolve: {
    alias: [
      {
        find: 'gmp',
        replacement: path.resolve(projectRootDir, 'src', 'gmp'),
      },
      {
        find: 'web',
        replacement: path.resolve(projectRootDir, 'src', 'web'),
      },
      {
        find: 'version',
        replacement: path.resolve(projectRootDir, 'src', 'version.ts'),
      },
      {
        find: '@gsa/testing',
        replacement: path.resolve(projectRootDir, 'src', 'testing.ts'),
      },
    ],
  },
  server: {
    port: 8080,
    host: '127.0.0.1',
    fs: {
      strict: true,
      allow: ['index.html', 'src', 'node_modules'],
    },
  },
  preview: {
    port: 8080,
    host: '127.0.0.1',
  },
  build: {
    outDir: 'build',
    // Suricatoos: the fonts stay files. The small ones (< 4 KiB) would become
    // data: URIs, which the font-src 'self' of the CSP of the nginx refuses.
    assetsInlineLimit: file => (/\.woff2?$/.test(file) ? false : undefined),
    rolldownOptions: {
      output: {
        minify: {
          compress: true,
          mangle: false,
        },
        codeSplitting: {
          groups: [
            {
              name: 'greenbone-ui-lib',
              test: /greenbone[/\\]ui-lib/,
            },
          ],
        },
      },
    },
  },
});
