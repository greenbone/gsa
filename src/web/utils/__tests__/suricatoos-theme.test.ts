/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// What the rules of the theme of Suricatoos (public/suricatoos-theme.css) select.
// The rules are read from the style sheet itself and tried on a small DOM with
// Element.matches(), which in jsdom 26 knows :has(): the test sees what a browser
// would select, and not only how a selector is written.

/// <reference types="node" />

import {afterEach, describe, expect, test} from '@gsa/testing';
import fs from 'node:fs';
import path from 'node:path';
import {type CssRule, cssRules} from 'web/testing/suricatoos-css';

const theme = fs.readFileSync(
  path.join(process.cwd(), 'public/suricatoos-theme.css'),
  'utf8',
);
const rules = cssRules(theme);

const items = (selector: string) => selector.split(',').map(s => s.trim());

// A selector item as Element.matches() takes it: without :hover, :focus,
// :focus-visible and the pseudo-elements, which select nothing in a DOM that is
// not on a screen.
const matchable = (item: string) =>
  item
    .replace(/::?(before|after)\b/g, '')
    .replace(/:(hover|focus-visible|focus)\b/g, '')
    .trim();

const hits = (rule: CssRule, elements: Element[]) =>
  items(rule.selector).some(item =>
    elements.some(element => element.matches(matchable(item))),
  );

const declarations = (rule: CssRule | undefined) =>
  (rule?.declarations ?? []).map(d => `${d.prop}: ${d.value}`);

const ROOT = rules
  .filter(r => r.selector === ':root')
  .flatMap(r => r.declarations);

const rootValue = (prop: string) => {
  const found = ROOT.filter(d => d.prop === prop);
  return found.length === 1 ? found[0].value : undefined;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the login', () => {
  // The login is the page whose card has data-suricatoos-login. The old rule found
  // it by the lack of a class of the ui-lib (#app:not(:has([class*="_header_"]))),
  // which also holds for /about, a page without the shell.
  const LOGIN_BACKDROP = '#app:has([data-suricatoos-login]) > div';
  const loginRules = rules.filter(r =>
    r.selector.includes('[data-suricatoos-login]'),
  );

  test('the theme ties the look of the login to the attribute of its card', () => {
    expect(
      rules
        .filter(r => r.selector.includes(':has([class*="_header_"])'))
        .map(r => r.selector),
    ).toEqual([]);
    const backdrop = rules.find(r => r.selector === LOGIN_BACKDROP);
    expect(backdrop?.declarations.map(d => d.prop)).toContain('background');

    document.body.innerHTML =
      '<div id="app"><div><div data-suricatoos-login><h1>x</h1><input></div></div></div>';
    expect(document.querySelector('#app > div')?.matches(LOGIN_BACKDROP)).toBe(
      true,
    );
  });

  test('a page without the shell that is not the login (/about) takes none of its rules', () => {
    expect(loginRules.length).toBeGreaterThan(5);
    document.body.innerHTML =
      '<div id="app"><div><div data-sur-about><h1>x</h1><input><footer>y</footer></div></div></div>';
    const all = [...document.querySelectorAll('#app, #app *')];
    expect(
      loginRules.filter(rule => hits(rule, all)).map(r => r.selector),
    ).toEqual([]);
  });
});

describe('the rules of the old shell (the ui-lib)', () => {
  // They painted the header and the menu of the ui-lib, only without the new
  // shell on the page, for a style sheet swapped into an old image.
  test('no rule of the old shell is left', () => {
    // The F2 takes out the rules that painted the header and the menu of the
    // ui-lib without the new shell on the page, the rule of the footer of the
    // login of the F0, and the declaration that only the menu of the ui-lib read.
    expect(
      rules
        .filter(r =>
          [
            '_header_',
            '_root-active_',
            ':not(:has([data-sur-shell]))',
            '[data-suricatoos-login]) > div > footer',
          ].some(mark => r.selector.includes(mark)),
        )
        .map(r => r.selector),
    ).toEqual([]);
    expect(
      rules
        .flatMap(r => r.declarations)
        .filter(d => d.prop === '--app-navigation-link-icon-left-color'),
    ).toEqual([]);
  });

  test('the header of a dialog keeps its look with the new shell', () => {
    // A dialog opens in a portal, outside of #app: the theme paints its header by
    // the stable class that Mantine gives it, the same in production and in
    // vitest, with the tokens of the header.
    const dialog = rules.find(r => r.selector === '.mantine-Modal-header');
    expect(declarations(dialog)).toEqual([
      'background: var(--sur-header-bg)!important',
      'border-bottom: var(--sur-header-border)!important',
      'box-shadow: var(--sur-header-shadow)!important',
    ]);
    expect(
      rules
        .filter(
          r =>
            r.selector ===
            '.mantine-Modal-header .mantine-ActionIcon-root:hover',
        )
        .map(r => r.selector),
    ).toEqual([]);
  });
});

describe('the tokens', () => {
  test('the new tokens exist, and the cells of the tables use --sur-space-cell', () => {
    expect(rootValue('--sur-radius')).toBe('9px');
    expect(rootValue('--sur-space-cell')).toBe('11px 14px');
    expect(rootValue('--sur-focus')).toBe('var(--sur-accent)');
    for (const name of ['log', 'low', 'medium', 'high', 'critical']) {
      expect(rootValue(`--sur-sev-${name}`), name).toMatch(/^#[0-9a-f]{6}$/i);
    }
    const cells = rules.filter(
      r =>
        /\btable (thead th|tbody td)\b/.test(r.selector) &&
        r.declarations.some(d => d.prop === 'padding'),
    );
    expect(cells.length).toBe(2);
    for (const rule of cells) {
      expect(
        rule.declarations.find(d => d.prop === 'padding')?.value,
        rule.selector,
      ).toMatch(/^var\(--sur-space-cell\)/);
    }
  });

  test('the tokens of the header are the same in both schemes', () => {
    // The header (of the shell and of the dialogs) is dark in both schemes: its
    // four tokens are declared once, on :root, and in no block of a scheme.
    const TOKENS: [string, string][] = [
      ['--sur-header-bg', 'linear-gradient(180deg, #0d1826 0%, #0a1420 100%)'],
      ['--sur-header-border', '1px solid var(--sur-border)'],
      [
        '--sur-header-shadow',
        '0 1px 0 rgba(255,255,255,.03), 0 6px 18px rgba(0,0,0,.18)',
      ],
      ['--sur-header-text', '#e6eef8'],
    ];
    for (const [name, value] of TOKENS) {
      expect(rootValue(name), name).toBe(value);
      expect(
        rules.flatMap(r => r.declarations).filter(d => d.prop === name),
        name,
      ).toHaveLength(1);
    }
  });

  test('the theme defines the three variables of the tabs on :root, with !important, from the tokens', () => {
    // The ui-lib declares them on :root:not([data-mantine-color-scheme=dark]) (0,2,0);
    // a declaration of the theme only wins with !important.
    expect(rootValue('--app-navigation-link-active-background')).toBe(
      'var(--sur-accent-soft)!important',
    );
    expect(rootValue('--app-navigation-link-active-color')).toBe(
      'var(--sur-accent-text)!important',
    );
    expect(rootValue('--app-navigation-link-label-color')).toBe(
      'var(--sur-text)!important',
    );
  });
});

describe('the help of Greenbone', () => {
  test('the theme hides [data-sur-manual] with display:none, with no ancestor, so portals too', () => {
    const rule = rules.find(r => r.selector === '[data-sur-manual]');
    expect(declarations(rule)).toEqual(['display: none!important']);
    // a link of the manual in a portal (a card or a dialog), outside of #app
    document.body.innerHTML =
      '<div id="app"></div><a data-sur-manual href="x">Documentation</a>';
    expect(
      document.querySelector('body > a')?.matches(rule?.selector ?? 'x'),
    ).toBe(true);
    // the version of the notice of the feed without the end stays visible
    expect(
      rules.filter(r => r.selector.includes('data-sur-sem-manual')),
    ).toEqual([]);
  });
});

describe('the new shell', () => {
  // The rules of the shell of the fork (section 8b of the theme): the look of the
  // old shell, by the attribute of the new one (data-sur-shell).
  const NEW_HEADER = '[data-sur-shell] .mantine-AppShell-header';
  const ITEM = '[data-sur-shell] [data-sur-nav-item]';
  const rule = (selector: string) => rules.find(r => r.selector === selector);
  const page = (withShell: boolean) =>
    '<div id="app"><div' +
    (withShell ? ' data-sur-shell' : '') +
    '>' +
    '<header class="mantine-AppShell-header"><button class="mantine-ActionIcon-root"></button></header>' +
    '<nav class="mantine-AppShell-navbar"><a data-sur-nav-item data-active aria-current="page">' +
    '<span class="mantine-NavLink-section"><svg></svg></span></a></nav>' +
    '</div></div>';
  const shellRules = rules.filter(
    r =>
      r.selector.includes('[data-sur-shell]') &&
      !r.selector.includes(':not(:has([data-sur-shell]))'),
  );

  test('the rules of the new shell are the ones of the table of Task 9', () => {
    expect(declarations(rule(NEW_HEADER))).toEqual([
      'background: var(--sur-header-bg)!important',
      'border-bottom: var(--sur-header-border)!important',
      'box-shadow: var(--sur-header-shadow)!important',
      'color: var(--sur-header-text)',
    ]);
    expect(
      declarations(rule(`${NEW_HEADER} .mantine-ActionIcon-root`)),
    ).toEqual(['color: inherit!important']);
    expect(
      declarations(rule(`${NEW_HEADER} .mantine-ActionIcon-root:hover`)),
    ).toEqual(['color: var(--sur-header-accent)!important']);
    expect(
      declarations(rule('[data-sur-shell] .mantine-AppShell-navbar')),
    ).toEqual([
      'background: var(--sur-surface)!important',
      'border-right: 1px solid var(--sur-border)!important',
      'overflow-y: auto',
    ]);
    const item = declarations(rule(ITEM));
    expect(item).toContain('border-radius: var(--sur-radius)!important');
    expect(item).toContain('color: var(--sur-text)!important');
    expect(declarations(rule(`${ITEM}:hover`))).toEqual([
      'background: var(--sur-accent-soft)!important',
    ]);
    expect(
      declarations(rule(`${ITEM}[data-active], ${ITEM}[aria-current='page']`)),
    ).toEqual([
      'background: var(--sur-accent-soft)!important',
      'color: var(--sur-accent-text)!important',
      'font-weight: 600!important',
    ]);
    expect(declarations(rule(`${ITEM} .mantine-NavLink-section`))).toEqual([
      'color: var(--sur-text-dim)',
    ]);
    expect(
      declarations(rule(`${ITEM}:focus-visible, ${NEW_HEADER} :focus-visible`)),
    ).toEqual([
      'outline: 2px solid var(--sur-focus)!important',
      'outline-offset: 2px',
    ]);
  });

  test('they select inside the new shell, and nothing without it', () => {
    expect(shellRules.length).toBeGreaterThan(7);
    document.body.innerHTML = page(true);
    const withShell = [...document.querySelectorAll('#app *')];
    expect(
      shellRules.filter(r => !hits(r, withShell)).map(r => r.selector),
    ).toEqual([]);
    document.body.innerHTML = page(false);
    const without = [...document.querySelectorAll('#app *')];
    expect(
      shellRules.filter(r => hits(r, without)).map(r => r.selector),
    ).toEqual([]);
  });

  test('no color is written directly in the components of the fork (the measure of O3)', () => {
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          return entry.name === '__tests__' ? [] : walk(full);
        }
        return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
      });
    const files = [
      'src/web/components/suricatoos',
      'src/web/pages/about',
    ].flatMap(root => walk(path.join(process.cwd(), root)));
    expect(files.length).toBeGreaterThan(5);
    const offenders: string[] = [];
    for (const file of files) {
      const code = fs
        .readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      for (const found of code.matchAll(
        /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g,
      )) {
        offenders.push(`${path.relative(process.cwd(), file)}: ${found[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe('the dialog', () => {
  test('no rule of the theme names the drag handle of the dialog', () => {
    // the F3 takes the handle out of the title (Dialog.tsx)
    expect(
      rules
        .filter(r => r.selector.includes('dialog-title-button'))
        .map(r => r.selector),
    ).toEqual([]);
  });
});

describe('the icons in the dark scheme', () => {
  test('the theme paints the marked icons in the dark scheme only', () => {
    const marked = rules.filter(r =>
      r.selector.includes('data-sur-icone-padrao'),
    );
    expect(marked.map(r => [r.selector, declarations(r)])).toEqual([
      [
        "[data-mantine-color-scheme='dark'] span[data-sur-icone-padrao] svg.lucide",
        ['stroke: var(--sur-text-dim)'],
      ],
      [
        "[data-mantine-color-scheme='dark'] .mantine-ActionIcon-root[data-sur-icone-padrao]",
        ['color: var(--sur-text-dim)'],
      ],
      [
        "[data-mantine-color-scheme='dark'] .mantine-ActionIcon-root[data-sur-icone-padrao]:disabled:not([data-loading])",
        ['color: var(--sur-icon-disabled)!important'],
      ],
    ]);
    for (const item of marked.flatMap(r => items(r.selector))) {
      expect(item.startsWith("[data-mantine-color-scheme='dark'] "), item).toBe(
        true,
      );
    }
  });

  test('the token of the disabled icon is in both schemes', () => {
    const declared = (scheme: string) =>
      rules
        .filter(r => r.selector === `[data-mantine-color-scheme='${scheme}']`)
        .flatMap(r => r.declarations)
        .filter(d => d.prop === '--sur-icon-disabled')
        .map(d => d.value);
    expect(declared('light')).toEqual(['#999999']);
    expect(declared('dark')).toEqual(['#66788f']);
  });
});
