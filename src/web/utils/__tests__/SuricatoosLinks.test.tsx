/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The links of the GSA that carried the brand of Greenbone: the dialog of an
// external link. The tests of the upstream for these components stay as they
// are; these ones check what the fork changes.

/// <reference types="node" />

import {Anchor, Menu} from '@mantine/core';
import {describe, expect, test, testing} from '@gsa/testing';
import {fireEvent, rendererWith, screen, wait} from 'web/testing';
import fs from 'node:fs';
import path from 'node:path';
import Dialog from 'web/components/dialog/Dialog';
import ManualIcon from 'web/components/icon/ManualIcon';
import ExternalLink from 'web/components/link/ExternalLink';
import ManualLink from 'web/components/link/ManualLink';
import FeedSyncNotification from 'web/components/notification/FeedSyncNotification/FeedSyncNotification';
import {setSyncStatus} from 'web/store/feedStatus/actions';
import {cssRules} from 'web/testing/suricatoos-css';

const WITHOUT_THE_END =
  'Please wait while the feed is syncing. Scans are not available during this time.';

const readCss = (file: string) =>
  fs.readFileSync(path.join(process.cwd(), file), 'utf8');

const items = (selector: string) => selector.split(',').map(s => s.trim());

// the states of a link, as a pseudo-class not followed by more of a name
// (:focus, and not :focus-visible)
const STATES = /:(link|visited|hover|focus)(?![\w-])/g;
const IMPORTANT = /\s*!important\s*$/i;

describe('the dialog of an external link', () => {
  test('uses the name of the product', () => {
    const {render} = rendererWith({
      gmp: {settings: {vendorTitle: 'Suricatoos'}},
      capabilities: true,
      router: true,
    });
    const {element} = render(
      <ExternalLink title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );
    fireEvent.click(element);
    const dialog = screen.getDialog();
    expect(dialog).toHaveTextContent('You are leaving Suricatoos');
    expect(dialog).toHaveTextContent(
      'Suricatoos does not endorse the content you will see there.',
    );
    expect(dialog.textContent).not.toMatch(/OPENVAS|Greenbone/);
  });

  test('without the gmp, it opens with the name of the appliance', () => {
    const {render} = rendererWith({capabilities: true, router: true});
    const {element} = render(
      <ExternalLink title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );
    fireEvent.click(element);
    expect(screen.getDialog()).toHaveTextContent('You are leaving OPENVAS');
  });
});

describe('the help of Greenbone, hidden by the theme', () => {
  // Until Suricatoos has documentation of its own, the links to the manual of
  // Greenbone stay on the page (the tests of the upstream find them) and the theme
  // hides them by the attribute (suricatoosTheme).
  const gmp = {
    settings: {manualUrl: 'http://localhost/manual'},
    feedstatus: {
      checkFeedSync: () => Promise.resolve({isSyncing: false, error: null}),
    },
  };

  test('the ManualLink puts the attribute on its link, also through the ManualIcon', () => {
    const {render} = rendererWith({gmp, capabilities: true, router: true});
    render(
      <>
        <ManualLink page="scanning">Documentation</ManualLink>
        <ManualIcon page="tasks" title="Help: Tasks" />
      </>,
    );
    expect(document.querySelectorAll('a[data-sur-manual]')).toHaveLength(2);
  });

  test('the notice of the feed has the two versions, and the one without the end has no link', async () => {
    const {render, store} = rendererWith({store: true, gmp});
    render(<FeedSyncNotification />);
    await wait();
    store.dispatch(setSyncStatus(true));
    await wait();
    const withTheEnd = document.querySelector('span[data-sur-manual]');
    const withoutTheEnd = document.querySelector('[data-sur-sem-manual]');
    expect(withTheEnd?.querySelector('a[data-sur-manual]')).not.toBeNull();
    expect(withoutTheEnd).toHaveTextContent(WITHOUT_THE_END);
    expect(withoutTheEnd?.querySelector('a')).toBeNull();
    expect(screen.getByText(WITHOUT_THE_END)).toBe(withoutTheEnd);
  });
});

describe('the links of Mantine against the links of the GSA', () => {
  // The GlobalStyles.tsx of the GSA paints every link (a:link, a:visited, a:hover
  // and a:focus) with specificity 0,1,1, which beats the class of the Anchor and
  // of the item of the Menu of Mantine (0,1,0): the links of the fork (the About
  // of the login and the two of its page, the links of the user menu) would come
  // out in the blue of the GSA (2,3:1 on the card of the dark scheme) and,
  // visited, in the purple of the browser. Its rules have no !important, so a
  // rule of the theme with !important wins in every state that the GSA paints.
  const theme = cssRules(readCss('public/suricatoos-theme.css'));
  // the CSS of the createGlobalStyle, without its interpolations
  const gsa = cssRules(
    (
      readCss('src/web/components/layout/GlobalStyles.tsx').match(
        /createGlobalStyle`([^`]*)`/,
      )?.[1] ?? ''
    ).replace(/\$\{[^}]*\}/g, 'x'),
  );

  // what the GSA paints on a link: the state, the property and the value
  const painted = gsa.flatMap(rule =>
    items(rule.selector)
      .filter(item => /^a:/.test(item))
      .flatMap(item =>
        rule.declarations
          .filter(d => d.prop === 'color' || d.prop === 'text-decoration')
          .map(d => ({state: item.slice(1), prop: d.prop, value: d.value})),
      ),
  );

  const matches = (element: Element, selector: string) => {
    try {
      return element.matches(selector);
    } catch {
      // a pseudo-element, or a pseudo-class that jsdom does not know
      return false;
    }
  };

  // The values with !important that the theme gives to the property of the
  // element in the state: rules written for that state, or for no state.
  const themeValues = (element: Element, state: string, prop: string) =>
    theme.flatMap(rule => {
      const covers = items(rule.selector).some(item => {
        const states: string[] = item.match(STATES) ?? [];
        return (
          (states.length === 0 || states.includes(state)) &&
          matches(element, item.replace(STATES, ''))
        );
      });
      return covers
        ? rule.declarations
            .filter(d => d.prop === prop && IMPORTANT.test(d.value))
            .map(d => d.value.replace(IMPORTANT, ''))
        : [];
    });

  test('the GSA paints the four states of a link, without !important', () => {
    expect(painted.filter(p => p.prop === 'color').map(p => p.state)).toEqual([
      ':link',
      ':visited',
      ':hover',
      ':focus',
    ]);
    for (const p of painted) {
      expect(p.value, `${p.state} ${p.prop}`).not.toMatch(IMPORTANT);
    }
  });

  test('an Anchor has the color of the links of the theme in every state', () => {
    const {render} = rendererWith({});
    render(<Anchor href="/about">About</Anchor>);
    const anchor = screen.getByRole('link', {name: 'About'});
    for (const {state} of painted.filter(p => p.prop === 'color')) {
      expect([...new Set(themeValues(anchor, state, 'color'))], state).toEqual([
        'var(--mantine-color-anchor)',
      ]);
    }
  });

  test('a link in a Menu has the color of its item, without underline, in every state', () => {
    const {render} = rendererWith({});
    render(
      <Menu opened>
        <Menu.Target>
          <button type="button">Menu</button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item component="a" href="/trashcan">
            Trashcan
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>,
    );
    const item = screen.getByRole('menuitem', {name: 'Trashcan', hidden: true});
    expect(item.tagName).toEqual('A');
    for (const {state, prop} of painted) {
      expect(
        [...new Set(themeValues(item, state, prop))],
        `${state} ${prop}`,
      ).toEqual([
        prop === 'color'
          ? 'var(--menu-item-color, var(--mantine-color-text))'
          : 'none',
      ]);
    }
  });
});

describe('the header of a dialog', () => {
  // The header of a dialog is dark in both schemes (the gradient of the token
  // --sur-header-bg on .mantine-Modal-header, as on the header of the page), so
  // its text cannot take
  // the color of the scheme: in the light one, Mantine paints the title near
  // black (1.00:1 on the header) and the close button gray (3.11:1), as measured
  // in the rehearsal of 01/12/2026, and under the mouse the close button gets
  // a near white background. The theme paints them with the colors of the
  // header, with !important. A var is read from the theme only if it has a
  // single value in it (the same in both schemes); one that changes with the
  // scheme fails here.
  const theme = cssRules(readCss('public/suricatoos-theme.css'));

  const rgb = (hex: string) => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
    expect(m, hex).not.toBeNull();
    return (m ?? []).slice(1).map(h => parseInt(h, 16));
  };

  // a value of the theme without !important: as it is, or, for a var, the single
  // value of the var in the theme
  const valueOf = (value: string): string => {
    const plain = value.replace(IMPORTANT, '').trim();
    const name = /^var\((--[\w-]+)\)$/.exec(plain)?.[1];
    if (name === undefined) {
      return plain;
    }
    const values = [
      ...new Set(
        theme
          .flatMap(r => r.declarations)
          .filter(d => d.prop === name)
          .map(d => d.value.replace(IMPORTANT, '')),
      ),
    ];
    expect(values, name).toHaveLength(1);
    return values[0];
  };

  // a color of the theme: a hex, or a var with a single hex value in the theme
  const resolve = (value: string): number[] => rgb(valueOf(value));

  const luminance = (color: number[]) => {
    const [r, g, b] = color.map(v => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: number[], b: number[]) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };

  // the lightest stop of the gradient of the header (the token of the header,
  // resolved): the lightest it can be
  const lightest = () => {
    const background = valueOf(
      theme
        .filter(r => r.selector === '.mantine-Modal-header')
        .flatMap(r => r.declarations)
        .find(d => d.prop === 'background')?.value ?? '',
    );
    const stops = [...background.matchAll(/#[0-9a-f]{6}(?![0-9a-f])/gi)].map(
      m => rgb(m[0]),
    );
    expect(stops.length).toBeGreaterThan(0);
    return stops.reduce((a, b) => (luminance(b) > luminance(a) ? b : a));
  };

  // a translucent background, rgba(r,g,b,a), over an opaque color
  const over = (value: string, base: number[]) => {
    const parts = /^rgba\(([^)]*)\)$/.exec(value.trim())?.[1].split(',');
    expect(parts, value).toHaveLength(4);
    const [r, g, b, a] = (parts ?? []).map(Number);
    return [r, g, b].map((c, i) => c * a + base[i] * (1 - a));
  };

  // The values with !important that the theme gives to the property of the
  // element: in rules for no state, or, with a state, in rules for that state.
  const important = (element: Element, prop: string, state = '') =>
    theme.flatMap(rule =>
      items(rule.selector).some(item => {
        const states: string[] = item.match(STATES) ?? [];
        const wanted =
          state === '' ? states.length === 0 : states.includes(state);
        try {
          return wanted && element.matches(item.replace(STATES, ''));
        } catch {
          return false;
        }
      })
        ? rule.declarations
            .filter(d => d.prop === prop && IMPORTANT.test(d.value))
            .map(d => d.value.replace(IMPORTANT, ''))
        : [],
    );

  const renderHeader = () => {
    const {render} = rendererWith({capabilities: true});
    render(<Dialog title="New Schedule" onClose={testing.fn()} />);
    const header = document.querySelector('.mantine-Modal-header') as Element;
    expect(header).not.toBeNull();
    return header;
  };

  test('its title and its close button read on the gradient, in both schemes', () => {
    const header = renderHeader();
    const parts: [string, string, number][] = [
      ['the title', '.mantine-Modal-title', 4.5],
      ['the close button', '.mantine-Modal-close', 3],
    ];
    for (const [name, selector, minimum] of parts) {
      const element = header.querySelector(selector) as Element;
      expect(element, name).not.toBeNull();
      const colors = [...new Set(important(element, 'color'))];
      expect(colors, name).toHaveLength(1);
      expect(
        contrast(resolve(colors[0]), lightest()),
        name,
      ).toBeGreaterThanOrEqual(minimum);
    }
  });

  test('its close button still reads under the mouse, in both schemes', () => {
    const close = renderHeader().querySelector(
      '.mantine-Modal-close',
    ) as Element;
    const colors = [...new Set(important(close, 'color', ':hover'))];
    const backgrounds = [...new Set(important(close, 'background', ':hover'))];
    expect(colors).toHaveLength(1);
    expect(backgrounds).toHaveLength(1);
    const under = over(backgrounds[0], lightest());
    expect(contrast(resolve(colors[0]), under)).toBeGreaterThanOrEqual(3);
  });
});
