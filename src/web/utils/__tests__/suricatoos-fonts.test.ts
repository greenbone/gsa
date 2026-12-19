/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The fonts of the theme come from the bundle, not from a third-party CDN: the
// UI must not call anyone when it opens (the IP of the operator is personal
// data), must keep its type on a node without internet, and the CSP of the
// nginx (font-src 'self') refuses anything that is not a file of this origin.

/// <reference types="node" />

import {describe, expect, test} from '@gsa/testing';
import fs from 'node:fs';
import path from 'node:path';
import {cssRules} from 'web/testing/suricatoos-css';

// The tests run from the root of the project (vitest is started there).
const root = process.cwd();

const read = (file: string) =>
  fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

const fontFiles = (pkg: string) =>
  fs.readdirSync(path.join(root, 'node_modules/@fontsource', pkg, 'files'));

// The weights the theme uses (the ones the old Google URL asked for).
const FONTS = [
  {pkg: 'inter', family: 'Inter', weights: [400, 500, 600, 700]},
  {pkg: 'space-grotesk', family: 'Space Grotesk', weights: [500, 600, 700]},
  {pkg: 'jetbrains-mono', family: 'JetBrains Mono', weights: [400, 500]},
];

const unquote = (value: string) => value.replace(/^['"]|['"]$/g, '');

describe('theme CSS', () => {
  const theme = read('public/suricatoos-theme.css');

  test('does not reference a font service of a third party', () => {
    expect(theme).not.toMatch(/fonts\.(googleapis|gstatic)\.com/i);
    // nor any other address: no @import and no url() leaves this origin
    expect(theme).not.toMatch(/@import/i);
    expect(theme).not.toMatch(/url\(\s*['"]?(https?:)?\/\//i);
  });

  // What the CSS falls back to while a font does not load: not shipped, on purpose.
  const FALLBACKS = [
    'system-ui',
    '-apple-system',
    'Segoe UI',
    'sans-serif',
    'monospace',
    'ui-monospace',
    'Menlo',
  ];

  test('the theme asks for the fonts the bundle ships, and only for them', () => {
    const asked = new Set<string>();
    for (const {declarations} of cssRules(theme)) {
      for (const {prop, value} of declarations) {
        if (
          prop === 'font-family' ||
          prop.startsWith('--mantine-font-family')
        ) {
          for (const part of value.replace(/!important/i, '').split(',')) {
            asked.add(unquote(part.trim()));
          }
        }
      }
    }
    const shipped = FONTS.map(({family}) => family);
    // a font the theme names that is neither shipped nor a fallback would fall
    // back to the system font without anyone noticing
    for (const family of asked) {
      expect([...shipped, ...FALLBACKS], family).toContain(family);
    }
    // and a font that is shipped but never used only weighs on the bundle
    for (const family of shipped) {
      expect([...asked], family).toContain(family);
    }
  });
});

describe('fontsource packages', () => {
  const pkg = JSON.parse(read('package.json')) as {
    dependencies: Record<string, string>;
  };
  const lock = JSON.parse(read('package-lock.json')) as {
    packages: Record<
      string,
      {version: string; resolved: string; integrity: string; license: string}
    >;
  };

  test.each(FONTS)(
    '$pkg is pinned to one exact version, locked and OFL',
    ({pkg: name}) => {
      const version = pkg.dependencies[`@fontsource/${name}`];
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);

      const locked = lock.packages[`node_modules/@fontsource/${name}`];
      expect(locked.version).toBe(version);
      expect(locked.license).toBe('OFL-1.1');
      expect(locked.resolved).toBe(
        `https://registry.npmjs.org/@fontsource/${name}/-/${name}-${version}.tgz`,
      );
      expect(locked.integrity).toMatch(/^sha512-[A-Za-z0-9+/]+={0,2}$/);

      const installed = JSON.parse(
        read(`node_modules/@fontsource/${name}/package.json`),
      ) as {version: string; license: string};
      expect(installed.version).toBe(version);
      expect(installed.license).toBe('OFL-1.1');
    },
  );

  test('the OFL notice shipped with the UI carries each license as the package has it', () => {
    const notice = read('public/licenses/fonts-OFL-1.1.txt');
    for (const {pkg: name, family} of FONTS) {
      const version = pkg.dependencies[`@fontsource/${name}`];
      expect(notice).toContain(`${family} - @fontsource/${name} ${version}`);
      expect(notice).toContain(
        read(`node_modules/@fontsource/${name}/LICENSE`).trimEnd(),
      );
    }
  });
});

describe('what the entry point imports', () => {
  const entry = read('src/index.tsx');
  const imported = [
    ...entry.matchAll(/^import '(@fontsource\/[^']+)';$/gm),
  ].map(m => m[1]);

  test('is only the weights the theme uses', () => {
    const expected = FONTS.flatMap(({pkg, weights}) =>
      weights.map(weight => `@fontsource/${pkg}/${weight}.css`),
    );
    expect([...imported].sort()).toEqual([...expected].sort());
  });

  describe.each(FONTS)('$family', ({pkg, family, weights}) => {
    test.each(weights)(
      '%i: files of this origin, with font-display swap',
      weight => {
        const faces = cssRules(
          read(`node_modules/@fontsource/${pkg}/${weight}.css`),
        ).filter(rule => rule.selector === '@font-face');
        expect(faces.length).toBeGreaterThan(0);

        for (const face of faces) {
          const decl = (prop: string) =>
            face.declarations.find(d => d.prop === prop)?.value ?? '';
          expect(unquote(decl('font-family'))).toBe(family);
          expect(decl('font-weight')).toBe(String(weight));
          expect(decl('font-display')).toBe('swap');

          const urls = [...decl('src').matchAll(/url\(([^)]+)\)/g)].map(m =>
            unquote(m[1]),
          );
          expect(urls.length).toBeGreaterThan(0);
          for (const url of urls) {
            // a relative file of the package, which the build bundles
            expect(url).toMatch(/^\.\/files\/[a-z0-9-]+\.woff2?$/);
            expect(fontFiles(pkg), url).toContain(path.basename(url));
          }
        }
      },
    );
  });
});

describe('the CSS reader of the tests', () => {
  test('reads rules, drops comments and the at-rules around them', () => {
    const rules = cssRules(`
      /* a comment with { braces } and a: b; */
      a, b:hover { color: red!important; --x: 1 }
      @media (min-width: 1px) {
        .c { MARGIN: 0 }
        @keyframes k { to { opacity: 1 } }
      }
    `);
    expect(rules.map(r => r.selector)).toEqual(['a, b:hover', '.c', 'to']);
    expect(rules[0].declarations).toEqual([
      {prop: 'color', value: 'red!important'},
      {prop: '--x', value: '1'},
    ]);
    // the name of a property is not case sensitive
    expect(rules[1].declarations).toEqual([{prop: 'margin', value: '0'}]);
  });

  test('does not split a declaration at the semicolon of a url() or a string', () => {
    const [face] = cssRules(
      `@font-face { font-family: 'A;B'; src: url(data:font/woff2;base64,AAAA) format('woff2'); font-display: swap }`,
    );
    expect(face.selector).toBe('@font-face');
    expect(face.declarations.map(d => d.prop)).toEqual([
      'font-family',
      'src',
      'font-display',
    ]);
    expect(face.declarations[1].value).toContain('data:font/woff2;base64,AAAA');
  });
});
