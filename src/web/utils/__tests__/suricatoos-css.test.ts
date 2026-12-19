/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The helpers of the CSS of the tests (src/web/testing/suricatoos-css.ts), on
// rules written here: the specificity and the cascade that the tests of the theme
// measure with must be the ones of the browser, or a test of the theme can pass
// while the screen does not.

import {describe, expect, test} from '@gsa/testing';
import {
  cssRules,
  selectorItems,
  specificity,
  winningValue,
} from 'web/testing/suricatoos-css';

describe('the specificity of a selector', () => {
  test.each([
    ['#app', [1, 0, 0]],
    ['.a.b', [0, 2, 0]],
    ['div p', [0, 0, 2]],
    ['*', [0, 0, 0]],
    ["[data-x='y'] .a:hover", [0, 3, 0]],
    ['tr:nth-child(even) td', [0, 1, 2]],
    // a pseudo-element counts as a type, with two colons or with one
    ['a::before', [0, 0, 2]],
    ['a:before', [0, 0, 2]],
    // :not(), :is() and :has() count as their most specific argument
    ["input:not([type='checkbox'])", [0, 1, 1]],
    [':is(#x, .y) p', [1, 0, 1]],
    ['#app:has([data-suricatoos-login]) > div', [1, 1, 1]],
    // :where() counts nothing
    [':where(.a, .b) .c', [0, 1, 0]],
    [
      ":where([data-mantine-color-scheme='dark']) .mantine-ActionIcon-root[data-sur-icone-padrao]",
      [0, 2, 0],
    ],
  ])('%s is %j', (selector, expected) => {
    expect(specificity(selector)).toEqual(expected);
  });
});

describe('the items of a list of selectors', () => {
  test('a comma inside parentheses does not split', () => {
    expect(selectorItems(':where(.a, .b) .c, .d')).toEqual([
      ':where(.a, .b) .c',
      '.d',
    ]);
  });
});

describe('the value that wins', () => {
  const winner = (css: string, prop: string, hover = false) => {
    document.body.innerHTML =
      '<div id="app"><input class="y" type="text"></div>';
    try {
      return winningValue(
        cssRules(css),
        document.querySelector('input') as Element,
        prop,
        {hover},
      );
    } finally {
      document.body.innerHTML = '';
    }
  };

  test('of two rules as specific, the later wins', () => {
    expect(winner('input { color:red } input { color:blue }', 'color')).toBe(
      'blue',
    );
  });

  test('the more specific rule wins, whatever the order', () => {
    expect(winner('input.y { color:blue } input { color:red }', 'color')).toBe(
      'blue',
    );
  });

  test('!important wins over the specificity', () => {
    expect(
      winner(
        'input { color:red!important } #app input.y { color:blue }',
        'color',
      ),
    ).toBe('red');
  });

  test('of two declarations in a rule, the later wins, unless the first is !important', () => {
    expect(winner('input { color:red; color:blue }', 'color')).toBe('blue');
    expect(winner('input { color:red!important; color:blue }', 'color')).toBe(
      'red',
    );
  });

  test(':not() counts as its argument', () => {
    // (0,1,1) against (0,1,1): the later wins, as in the browser
    expect(
      winner(
        "input:not([type='checkbox']) { color:red } input.y { color:blue }",
        'color',
      ),
    ).toBe('blue');
  });

  test(':where() counts nothing', () => {
    document.body.innerHTML = '<div id="app"><input></div>';
    expect(document.querySelector('input')?.matches(':where(#app) input')).toBe(
      true,
    );
    document.body.innerHTML = '';
    // (0,1,1) against (0,0,1): the more specific wins, though it comes first
    expect(
      winner(
        'input.y { color:blue } :where(#app) input { color:red }',
        'color',
      ),
    ).toBe('blue');
  });

  test('a list inside :is() stays one item, and counts as its most specific selector', () => {
    // (1,0,1) against (0,1,1): the rule with :is() wins, though it comes first
    expect(
      winner(
        ':is(#app, .z) input { color:red } input.y { color:blue }',
        'color',
      ),
    ).toBe('red');
  });

  test('a rule for under the mouse counts only with the hover', () => {
    expect(winner('input:hover { color:red }', 'color')).toBeUndefined();
    expect(winner('input:hover { color:red }', 'color', true)).toBe('red');
  });

  test('a pseudo-element gives nothing to the element itself', () => {
    expect(winner('input::before { color:red }', 'color')).toBeUndefined();
  });

  test('a selector that jsdom does not take is left out', () => {
    expect(winner('input[ { color:red }', 'color')).toBeUndefined();
  });

  test('an element that is not there fails, instead of measuring nothing', () => {
    // a guard that expects no value would pass with a wrong target
    expect(() =>
      winningValue(
        cssRules('input { color:red }'),
        null as unknown as Element,
        'color',
        {hover: false},
      ),
    ).toThrow();
  });
});
