/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Contrast of the colors of the theme of Suricatoos (public/suricatoos-theme.css)
// in both color schemes, by WCAG 2.1 AA: 4.5:1 for text, 3:1 for the boundary of
// a form control and for the ring of the focus. The colors are read from the
// style sheet itself (the custom properties of each scheme, with the cascade of
// the file), so a color that is changed there is checked here.

/// <reference types="node" />

import {afterEach, beforeEach, describe, expect, test} from '@gsa/testing';
import fs from 'node:fs';
import path from 'node:path';
import {cssRules, winningValue} from 'web/testing/suricatoos-css';
import {PILL_COLORS, SurColors} from 'web/utils/suricatoos-colors';

type Scheme = 'light' | 'dark';
type Rgba = [number, number, number, number];

interface Declared {
  value: string;
  important: boolean;
  order: number;
}

const theme = fs.readFileSync(
  path.join(process.cwd(), 'public/suricatoos-theme.css'),
  'utf8',
);
const rules = cssRules(theme);

// The custom properties a color scheme sees: those of :root and of the block of
// the scheme. Of two declarations of the same property the !important one wins,
// and among equals (same specificity) the later one in the file, as the browser
// does.
const customProperties = (scheme: Scheme): Map<string, string> => {
  const best = new Map<string, Declared>();
  let order = 0;
  for (const rule of rules) {
    const selectors = rule.selector.split(',').map(s => s.trim());
    const applies = selectors.some(
      s => s === ':root' || s === `[data-mantine-color-scheme='${scheme}']`,
    );
    for (const declaration of rule.declarations) {
      order++;
      if (!applies || !declaration.prop.startsWith('--')) {
        continue;
      }
      const important = /!important\s*$/i.test(declaration.value);
      const value = declaration.value.replace(/\s*!important\s*$/i, '').trim();
      const current = best.get(declaration.prop);
      if (
        current === undefined ||
        (important && !current.important) ||
        (important === current.important && order > current.order)
      ) {
        best.set(declaration.prop, {value, important, order});
      }
    }
  }
  return new Map([...best].map(([name, d]) => [name, d.value]));
};

const parseColor = (text: string): Rgba => {
  const value = text.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value);
  if (hex) {
    const h =
      hex[1].length === 3
        ? hex[1]
            .split('')
            .map(c => c + c)
            .join('')
        : hex[1];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      1,
    ];
  }
  const fn = /^rgba?\(([^)]*)\)$/.exec(value);
  if (fn) {
    const p = fn[1]
      .split(/[,\s/]+/)
      .filter(Boolean)
      .map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  throw new Error(`not a color: ${text}`);
};

// A value with var() references, resolved against the properties of the scheme.
const resolve = (
  props: Map<string, string>,
  name: string,
  depth = 0,
): string => {
  const raw = props.get(name);
  if (raw === undefined || depth > 8) {
    throw new Error(`the theme does not define ${name}`);
  }
  const ref = /^var\(\s*(--[\w-]+)\s*(?:,[^)]*)?\)$/.exec(raw);
  return ref ? resolve(props, ref[1], depth + 1) : raw;
};

const over = ([r, g, b, a]: Rgba, base: Rgba): Rgba => [
  r * a + base[0] * (1 - a),
  g * a + base[1] * (1 - a),
  b * a + base[2] * (1 - a),
  1,
];

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminance = ([r, g, b]: Rgba) =>
  0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

// foreground over background; a translucent foreground is laid on the background
const contrast = (fg: Rgba, bg: Rgba): number => {
  const top = fg[3] < 1 ? over(fg, bg) : fg;
  const [a, b] = [luminance(top), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

const WHITE: Rgba = [255, 255, 255, 1];

// What the theme says about one color scheme.
const scheme = (name: Scheme) => {
  const props = customProperties(name);
  const color = (token: string): Rgba => parseColor(resolve(props, token));
  const surface = color('--sur-surface');
  const canvas = color('--sur-canvas');
  const soft = color('--sur-accent-soft');
  // the rule that stripes the rows of the tables: one for each scheme
  const stripe = rules
    .filter(
      r =>
        r.selector.includes('nth-child(even)') &&
        r.selector.includes('dark') === (name === 'dark'),
    )
    .map(r => r.declarations.find(d => d.prop === 'background')?.value)
    .filter((v): v is string => v !== undefined)
    .pop();
  const zebra = over(
    parseColor((stripe ?? '').replace(/\s*!important\s*$/i, '')),
    surface,
  );
  // the surfaces a piece of text can be on
  const backgrounds: Record<string, Rgba> = {
    surface,
    'surface-2': color('--sur-surface-2'),
    canvas,
    'table header': color('--sur-header'),
    'striped row': zebra,
    'hover on surface': over(soft, surface),
    'hover on canvas': over(soft, canvas),
    'hover on striped row': over(soft, zebra),
  };
  return {props, color, backgrounds, surface, canvas};
};

const SCHEMES: Scheme[] = ['light', 'dark'];

describe.each(SCHEMES)('theme colors, %s scheme', name => {
  const {color, backgrounds, surface, canvas, props} = scheme(name);
  const onEvery = (token: string, only?: string[]) =>
    Object.entries(backgrounds)
      .filter(([bg]) => only === undefined || only.includes(bg))
      .map(([bg, rgba]): [string, Rgba] => [bg, rgba])
      .map(([bg, rgba]) => ({
        pair: `${token} on ${bg}`,
        ratio: contrast(color(token), rgba),
      }));

  test('the text of the page reads on every surface', () => {
    for (const {pair, ratio} of onEvery('--sur-text')) {
      expect(ratio, pair).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('the dimmed text (descriptions, headers of tables, ticks of charts) reads on every surface', () => {
    for (const {pair, ratio} of onEvery('--sur-text-dim')) {
      expect(ratio, pair).toBeGreaterThanOrEqual(4.5);
    }
    for (const {pair, ratio} of onEvery('--sur-chart-text', [
      'surface',
      'canvas',
    ])) {
      expect(ratio, pair).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('the accent as text (links, active item of the menu and of the tabs) reads on every surface', () => {
    for (const {pair, ratio} of onEvery('--sur-accent-text')) {
      expect(ratio, pair).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('the text of an error reads on the page and in its box', () => {
    for (const {pair, ratio} of onEvery('--sur-danger-text', [
      'surface',
      'canvas',
      'striped row',
    ])) {
      expect(ratio, pair).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      contrast(
        color('--sur-danger-text'),
        over(color('--sur-danger-bg'), canvas),
      ),
      '--sur-danger-text on --sur-danger-bg',
    ).toBeGreaterThanOrEqual(4.5);
  });

  test('the eyebrow of the login reads on the card', () => {
    expect(
      contrast(color('--sur-coral-text'), surface),
      '--sur-coral-text on the card',
    ).toBeGreaterThanOrEqual(4.5);
  });

  test('the text of a button on its fill (primary and red buttons)', () => {
    const fills = [
      '--mantine-primary-color-filled',
      '--mantine-color-green-filled',
      '--mantine-color-blue-filled',
      '--mantine-color-teal-filled',
      '--mantine-color-red-filled',
      '--mantine-color-red-filled-hover',
      '--mantine-color-green-filled-hover',
    ];
    for (const fill of fills) {
      expect(
        contrast(WHITE, color(fill)),
        `white on ${fill}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('the colored text of Mantine (light buttons, badges, alerts, outline buttons, links) reads on the surfaces and on its own light fill', () => {
    const texts = [
      '--mantine-color-green-text',
      '--mantine-color-green-light-color',
      '--mantine-color-green-outline',
      '--mantine-color-blue-text',
      '--mantine-color-blue-light-color',
      '--mantine-color-blue-outline',
      '--mantine-color-teal-text',
      '--mantine-color-teal-light-color',
      '--mantine-color-red-text',
      '--mantine-color-red-light-color',
      '--mantine-color-red-outline',
      '--mantine-color-yellow-light-color',
      '--mantine-color-gray-light-color',
      '--mantine-color-anchor',
      '--mantine-color-error',
    ];
    for (const token of texts) {
      for (const bg of ['surface', 'canvas']) {
        expect(
          contrast(color(token), backgrounds[bg]),
          `${token} on ${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    // a light badge or alert: the text on its own translucent fill over the surface
    const lights: Array<[string, string]> = [
      ['--mantine-color-green-light-color', '--mantine-color-green-light'],
      ['--mantine-color-blue-light-color', '--mantine-color-blue-light'],
      ['--mantine-color-red-light-color', '--mantine-color-red-light'],
      ['--mantine-color-yellow-light-color', '--mantine-color-yellow-light'],
      ['--mantine-color-gray-light-color', '--mantine-color-gray-light'],
    ];
    for (const [text, fill] of lights) {
      for (const bg of ['surface', 'canvas']) {
        expect(
          contrast(color(text), over(color(fill), backgrounds[bg])),
          `${text} on ${fill} over ${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test('the boundary of a form control (field, select, checkbox, switch) is 3:1 against its surroundings', () => {
    for (const {pair, ratio} of onEvery('--sur-control-border', [
      'surface',
      'surface-2',
      'canvas',
      'table header',
      'striped row',
    ])) {
      expect(ratio, pair).toBeGreaterThanOrEqual(3);
    }
  });

  test('the accent of the focus ring and of the borders is 3:1 against the surfaces', () => {
    for (const {pair, ratio} of onEvery('--sur-accent', [
      'surface',
      'canvas',
    ])) {
      expect(ratio, pair).toBeGreaterThanOrEqual(3);
    }
  });

  test('the token of the focus is 3:1 against the surfaces', () => {
    for (const {pair, ratio} of onEvery('--sur-focus', ['surface', 'canvas'])) {
      expect(ratio, pair).toBeGreaterThanOrEqual(3);
    }
  });

  test('the text of the active tab reads on the active fill (laid on the surface)', () => {
    expect(
      contrast(
        color('--app-navigation-link-active-color'),
        over(color('--app-navigation-link-active-background'), surface),
      ),
      'active color on the active fill over the surface',
    ).toBeGreaterThanOrEqual(4.5);
  });

  test('every token of the theme that a rule uses is defined for this scheme', () => {
    // a misspelled token is an invalid value: the color falls back to the
    // inherited one and no test of a pair of colors would see it
    const used = new Set<string>();
    for (const rule of rules) {
      for (const declaration of rule.declarations) {
        for (const match of declaration.value.matchAll(
          /var\((--sur-[\w-]+)/g,
        )) {
          used.add(match[1]);
        }
      }
    }
    expect(used.size).toBeGreaterThan(10);
    expect([...used].filter(token => !props.has(token))).toEqual([]);
  });

  test('the dimmed color of Mantine is the dimmed color of the theme', () => {
    expect(resolve(props, '--mantine-color-dimmed')).toEqual(
      resolve(props, '--sur-text-dim'),
    );
  });
});

describe('the tokens of the severities', () => {
  // The charts paint the severities with the colors of Theme.tsx (d3 reads them in
  // JavaScript); the tokens of the theme repeat them, and only equality is checked:
  // the light ones are fills, not text (#D4DAE1 is 1.4:1 on white).
  test('are the colors of Theme.tsx', () => {
    const themeTsx = fs.readFileSync(
      path.join(process.cwd(), 'src/web/utils/theme.ts'),
      'utf8',
    );
    const root = customProperties('light');
    for (const name of ['Log', 'Low', 'Medium', 'High', 'Critical']) {
      const declared = new RegExp(
        `severityClass${name}:\\s*'(#[0-9a-fA-F]{6})'`,
      )
        .exec(themeTsx)?.[1]
        ?.toLowerCase();
      expect(declared, `severityClass${name} in theme.ts`).toBeDefined();
      expect(
        root.get(`--sur-sev-${name.toLowerCase()}`)?.toLowerCase(),
        name,
      ).toBe(declared);
    }
  });
});

describe('the link About of the login', () => {
  // The login of the F1 has no footer: the notice and the source code are on the
  // page About, and the card has a link to it (an Anchor of Mantine). The color
  // of an Anchor is --mantine-color-anchor, which the theme sets to the accent as
  // text, and the test of the theme colors reads that one on every surface, the
  // card (--sur-surface) included; suricatoosLinks checks that the a:link of the
  // GSA does not win over it.
  test('takes the color of the links of the theme', () => {
    for (const name of SCHEMES) {
      expect(customProperties(name).get('--mantine-color-anchor'), name).toBe(
        'var(--sur-accent-text)',
      );
    }
  });
});

// The value of `prop` that the theme gives to the element `target` of a DOM.
const winningIn = (
  html: string,
  target: string,
  prop: string,
  state: {hover: boolean},
): string | undefined => {
  document.body.innerHTML = html;
  try {
    const element = document.querySelector(target);
    // a guard that expects no value would pass with an element that is not there
    expect(element, target).not.toBeNull();
    return winningValue(rules, element as Element, prop, state);
  } finally {
    document.body.innerHTML = '';
  }
};

// The `color` that wins for the icon button of a DOM under the mouse.
const colorUnderMouse = (html: string): string | undefined =>
  winningIn(html, 'button', 'color', {hover: true});

// The custom properties of :root: the tokens that are the same in both schemes,
// as the ones of the header.
const ROOT_PROPS = new Map(
  rules
    .filter(r => r.selector === ':root')
    .flatMap(r => r.declarations)
    .filter(d => d.prop.startsWith('--'))
    .map((d): [string, string] => [
      d.prop,
      d.value.replace(/\s*!important\s*$/i, '').trim(),
    ]),
);

// A declared value without !important; a var() that is the whole value is
// resolved against :root.
const rootResolved = (value: string): string => {
  const plain = value.replace(/\s*!important\s*$/i, '').trim();
  const name = /^var\(\s*(--[\w-]+)\s*\)$/.exec(plain)?.[1];
  return name === undefined ? plain : resolve(ROOT_PROPS, name);
};

// The lightest stop of the gradient of the background of a rule (the token of the
// header, resolved): the lightest the header can be.
const lightestStopOf = (selector: string): Rgba => {
  const declared = rules
    .filter(r => r.selector === selector)
    .flatMap(r => r.declarations)
    .find(d => d.prop === 'background')?.value;
  expect(declared, selector).toBeDefined();
  const background = rootResolved(declared ?? '');
  const stops = [...background.matchAll(/#[0-9a-fA-F]{6}\b/g)].map(m =>
    parseColor(m[0]),
  );
  expect(stops.length).toBeGreaterThan(0);
  return stops.reduce((a, b) => (luminance(b) > luminance(a) ? b : a));
};

describe('the icon buttons of the new header', () => {
  // The header of the new shell (data-sur-shell) is dark in both schemes too, as
  // the one of the ui-lib: its text is light, and under the mouse an icon button
  // takes the light accent of the header, by a rule of its own.
  const NEW_HEADER = '[data-sur-shell] .mantine-AppShell-header';
  const html =
    '<div id="app"><div data-sur-shell><header class="mantine-AppShell-header">' +
    '<button class="mantine-ActionIcon-root"></button></header></div></div>';

  test('under the mouse an icon button of the header takes the light accent of the header', () => {
    expect(colorUnderMouse(html)).toBe('var(--sur-header-accent)');
  });

  test('the icon buttons of the rest of the page keep the accent as text', () => {
    // the rule of the header does not reach an icon button outside of it
    expect(
      colorUnderMouse(
        '<div id="app"><div data-sur-shell><main>' +
          '<button class="mantine-ActionIcon-root"></button></main></div></div>',
      ),
    ).toBe('var(--sur-accent-text)');
  });

  test.each(SCHEMES)(
    'the text and the icons read on the header, the icons with the hover fill on it (%s scheme, 4.5:1)',
    name => {
      const {color} = scheme(name);
      const lightest = lightestStopOf(NEW_HEADER);
      const text = rules
        .find(r => r.selector === NEW_HEADER)
        ?.declarations.find(d => d.prop === 'color')?.value;
      expect(text).toBeDefined();
      expect(
        contrast(parseColor(rootResolved(text ?? '')), lightest),
      ).toBeGreaterThanOrEqual(4.5);
      expect(colorUnderMouse(html)).toBe('var(--sur-header-accent)');
      const token = /^var\((--[\w-]+)\)$/.exec(
        colorUnderMouse(html) ?? '',
      )?.[1];
      expect(token).toBeDefined();
      expect(
        contrast(
          color(token as string),
          over(color('--sur-accent-soft'), lightest),
        ),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );
});

describe('the theme never paints text with a color that is only for borders and fills', () => {
  const textRules = rules.flatMap(rule =>
    rule.declarations
      .filter(d => d.prop === 'color' || d.prop === 'fill')
      .map(d => ({selector: rule.selector, prop: d.prop, value: d.value})),
  );

  test('--sur-accent is not a text color (--sur-accent-text is)', () => {
    const offenders = textRules.filter(r =>
      /var\(--sur-accent\)/.test(r.value),
    );
    expect(
      offenders.map(r => `${r.selector} { ${r.prop}: ${r.value} }`),
    ).toEqual([]);
  });

  test('--sur-coral is not a text color (--sur-coral-text is)', () => {
    const offenders = textRules.filter(r => /var\(--sur-coral\)/.test(r.value));
    expect(
      offenders.map(r => `${r.selector} { ${r.prop}: ${r.value} }`),
    ).toEqual([]);
  });
});

describe('the colors of the screens', () => {
  const light = scheme('light');
  const dark = scheme('dark');

  test('the fallback of each var() is the value of the light scheme of the theme', () => {
    for (const [name, value] of Object.entries(SurColors)) {
      const parts = /^var\((--[\w-]+),\s*(#[0-9a-fA-F]{3,6})\)$/.exec(value);
      expect(parts, `${name}: ${value}`).not.toBeNull();
      const [, token, fallback] = parts as RegExpExecArray;
      expect(parseColor(fallback), `${name} (${token})`).toEqual(
        light.color(token),
      );
    }
  });

  test('every color of the screens is a token that both schemes define', () => {
    for (const value of Object.values(SurColors)) {
      const token = /var\((--[\w-]+)/.exec(value)?.[1] as string;
      expect(() => light.color(token), token).not.toThrow();
      expect(() => dark.color(token), token).not.toThrow();
    }
  });

  test('white text on the status pills reads (4.5:1)', () => {
    for (const [status, fill] of Object.entries(PILL_COLORS)) {
      expect(
        contrast(WHITE, parseColor(fill)),
        `white on the ${status} pill`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  test.each([
    ['light', light],
    ['dark', dark],
  ])(
    'the text of the screens reads on every surface, %s scheme',
    (_name, t) => {
      for (const key of ['text', 'dimText', 'dangerText'] as const) {
        const token = /var\((--[\w-]+)/.exec(SurColors[key])?.[1] as string;
        for (const bg of ['surface', 'canvas', 'striped row']) {
          expect(
            contrast(t.color(token), t.backgrounds[bg]),
            `${key} (${token}) on ${bg}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
      // the box of the command: the text of the page on the surface it is drawn on
      for (const [text, bg] of [
        [SurColors.text, SurColors.codeBg],
        [SurColors.text, SurColors.surface],
      ]) {
        const fg = /var\((--[\w-]+)/.exec(text)?.[1] as string;
        const back = /var\((--[\w-]+)/.exec(bg)?.[1] as string;
        expect(
          contrast(t.color(fg), t.color(back)),
          `${fg} on ${back}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});

// The icon of lucide in the default color, as the DynamicIcon draws it with the
// mark (data-sur-icone-padrao): as a button, disabled, and static.
const MARKED_BUTTON =
  '<button class="mantine-ActionIcon-root" data-sur-icone-padrao=""></button>';
const MARKED_DISABLED =
  '<button class="mantine-ActionIcon-root" data-sur-icone-padrao="" disabled></button>';
const MARKED_STATIC =
  '<span data-sur-icone-padrao=""><svg class="lucide"></svg></span>';

describe('the icons in the dark scheme', () => {
  // The theme paints the marked icon in the dark scheme only: each test puts the
  // dark scheme on the root, and takes it off at the end.
  beforeEach(() => {
    document.documentElement.setAttribute('data-mantine-color-scheme', 'dark');
  });
  afterEach(() => {
    document.documentElement.removeAttribute('data-mantine-color-scheme');
  });

  test('a marked icon button is the dimmed gray, and the accent under the mouse', () => {
    expect(winningIn(MARKED_BUTTON, 'button', 'color', {hover: false})).toBe(
      'var(--sur-text-dim)',
    );
    expect(winningIn(MARKED_BUTTON, 'button', 'color', {hover: true})).toBe(
      'var(--sur-accent-text)',
    );
  });

  test('a disabled marked icon button keeps its gray, also under the mouse, on the fill of Mantine', () => {
    for (const hover of [true, false]) {
      expect(
        winningIn(MARKED_DISABLED, 'button', 'color', {hover}),
        `hover: ${hover}`,
      ).toBe('var(--sur-icon-disabled)');
      // the fill of the disabled is the one of Mantine: the theme gives none
      expect(
        winningIn(MARKED_DISABLED, 'button', 'background', {hover}),
        `hover: ${hover}`,
      ).toBeUndefined();
    }
  });

  test('a marked static icon draws with the dimmed gray', () => {
    expect(winningIn(MARKED_STATIC, 'svg', 'stroke', {hover: false})).toBe(
      'var(--sur-text-dim)',
    );
  });

  // guard: passes before and after the change
  test('the icon of the New of the tasks keeps the color of its text', () => {
    // the New of the tasks is a menu: a static icon inside the filled button
    expect(
      winningIn(
        `<div data-sur-destaque="">${MARKED_STATIC}</div>`,
        'svg',
        'stroke',
        {hover: false},
      ),
    ).toBe('currentColor');
  });

  // guard: passes before and after the change
  test('an icon with a color of its own gets no color from the theme', () => {
    expect(
      winningIn(
        '<button class="mantine-ActionIcon-root"></button>',
        'button',
        'color',
        {hover: false},
      ),
    ).toBeUndefined();
  });

  // guard: passes before and after the change
  test('the icons of the header keep its color', () => {
    expect(
      winningIn(
        '<div data-sur-shell=""><header class="mantine-AppShell-header">' +
          `${MARKED_BUTTON}</header></div>`,
        'button',
        'color',
        {hover: false},
      ),
    ).toBe('inherit');
  });

  test('the disabled gray of an icon reads on the fill of the disabled and is dimmer than the dimmed gray', () => {
    // the fill of the disabled: in the dark scheme Mantine gives
    // --mantine-color-disabled the value var(--mantine-color-dark-6) (its default
    // resolver of the CSS variables; neither the ui-lib nor the GSA change it),
    // and the theme sets the dark-6
    const {color} = scheme('dark');
    const fill = color('--mantine-color-dark-6');
    const disabled = contrast(color('--sur-icon-disabled'), fill);
    expect(disabled).toBeGreaterThanOrEqual(3);
    expect(disabled).toBeLessThan(contrast(color('--sur-text-dim'), fill));
  });
});

describe('the hover of the icon buttons', () => {
  // The hover of the section 7 leaves out the disabled and the loading, as
  // Mantine does (§6.2 of the design): under the mouse, in both schemes, they
  // keep the look that Mantine gives them.
  test.each([
    ['disabled', '<button class="mantine-ActionIcon-root" disabled></button>'],
    [
      'data-disabled',
      '<button class="mantine-ActionIcon-root" data-disabled="true"></button>',
    ],
    [
      'loading',
      '<button class="mantine-ActionIcon-root" disabled data-loading="true"></button>',
    ],
  ])(
    'under the mouse, a %s icon button gets nothing from the theme',
    (_name, html) => {
      for (const prop of ['color', 'background']) {
        expect(
          winningIn(html, 'button', prop, {hover: true}),
          prop,
        ).toBeUndefined();
      }
    },
  );

  // guard: passes before and after the change
  test('under the mouse, an icon button takes the accent and its fill', () => {
    const html = '<button class="mantine-ActionIcon-root"></button>';
    expect(winningIn(html, 'button', 'color', {hover: true})).toBe(
      'var(--sur-accent-text)',
    );
    expect(winningIn(html, 'button', 'background', {hover: true})).toBe(
      'var(--sur-accent-soft)',
    );
  });
});

describe('the measure of this file', () => {
  test('a target that is not in the DOM fails, instead of measuring nothing', () => {
    // a guard that expects no value would pass with a wrong target
    expect(() =>
      winningIn('<div></div>', 'button', 'color', {hover: false}),
    ).toThrow();
  });
});

describe('the icons in the light scheme', () => {
  // guard: passes before and after the change
  test('in the light scheme, none of this applies', () => {
    document.documentElement.setAttribute('data-mantine-color-scheme', 'light');
    try {
      expect(
        winningIn(MARKED_BUTTON, 'button', 'color', {hover: false}),
      ).toBeUndefined();
      expect(
        winningIn(MARKED_STATIC, 'svg', 'stroke', {hover: false}),
      ).toBeUndefined();
    } finally {
      document.documentElement.removeAttribute('data-mantine-color-scheme');
    }
  });
});

describe('the information panel in the dark scheme', () => {
  // The panel, the error panel, their bands and the X, by the marks of the fork
  // (§6.2 of the design): the colors are the ones the theme gives them in the
  // dark scheme. The bands have no color of their own: they inherit the text of
  // the panel, which winningIn does not follow.
  const PANEL =
    '<div data-sur-painel-info=""><div data-sur-painel-info-cabecalho="">' +
    '<button class="mantine-ActionIcon-root"></button></div>' +
    '<div data-sur-painel-info-rodape=""></div></div>';
  const ERROR_PANEL = PANEL.replace(
    'data-sur-painel-info=""',
    'data-sur-painel-info="aviso"',
  );
  beforeEach(() => {
    document.documentElement.setAttribute('data-mantine-color-scheme', 'dark');
  });
  afterEach(() => {
    document.documentElement.removeAttribute('data-mantine-color-scheme');
  });

  test('the text and the X read on everything the panel draws', () => {
    const {color} = scheme('dark');
    // the token of a var() that the theme gives, resolved in the dark scheme
    const resolved = (value: string | undefined): Rgba => {
      const token = /^var\((--[\w-]+)\)$/.exec(value ?? '')?.[1];
      expect(token, `${value}`).toBeDefined();
      return color(token as string);
    };
    const given = (html: string, target: string, prop: string) =>
      resolved(winningIn(html, target, prop, {hover: false}));
    for (const html of [PANEL, ERROR_PANEL]) {
      const body = given(html, '[data-sur-painel-info]', 'background-color');
      const text = given(html, '[data-sur-painel-info]', 'color');
      const x = given(html, 'button', 'color');
      const heading = over(
        given(html, '[data-sur-painel-info-cabecalho]', 'background-color'),
        body,
      );
      const footer = over(
        given(html, '[data-sur-painel-info-rodape]', 'background-color'),
        body,
      );
      expect(contrast(text, body), 'text on the body').toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrast(text, heading),
        'text on the heading',
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(text, footer),
        'text on the footer',
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrast(x, heading), 'X on the heading').toBeGreaterThanOrEqual(
        3,
      );
      // under the mouse, the rule of the section 7 gives the X the accent and
      // its translucent fill, laid on the heading
      const xUnderMouse = resolved(
        winningIn(html, 'button', 'color', {hover: true}),
      );
      const fillUnderMouse = over(
        resolved(winningIn(html, 'button', 'background', {hover: true})),
        heading,
      );
      expect(
        contrast(xUnderMouse, fillUnderMouse),
        'X under the mouse',
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
