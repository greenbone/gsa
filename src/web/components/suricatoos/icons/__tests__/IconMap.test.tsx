/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type ComponentType} from 'react';
import {describe, expect, test, testing} from '@gsa/testing';
import {rendererWith} from 'web/testing';
import * as icons from 'web/components/icon';
import {SURICATOOS_ICON_MAP} from 'web/components/suricatoos/icons/icon-map';

// The registry of icons (web/components/icon/index.tsx) exports 129 names for its
// 128 entries (the scan config twice). Drawn with no props, each one shows its
// default identifier as the data-testid.
const registry = Object.entries(icons) as unknown as [
  string,
  ComponentType<Record<string, unknown>>,
][];

const draw = (Icon: ComponentType<Record<string, unknown>>) => {
  const {render} = rendererWith({});
  return render(<Icon />).container;
};

describe('the map of the icons of the fork', () => {
  test('every key of the map is an identifier of the registry, and the map has the 58 entries drawn by Greenbone', () => {
    const identifiers = new Set(
      registry.map(([, Icon]) =>
        draw(Icon).querySelector('[data-testid]')?.getAttribute('data-testid'),
      ),
    );
    const keys = Object.keys(SURICATOOS_ICON_MAP);
    expect(keys).toHaveLength(58);
    expect(keys.filter(key => !identifiers.has(key))).toEqual([]);
  });

  test('no registry icon draws a Greenbone SVG', () => {
    // the covering direction (Review Focus 1): every export, and not only the keys of
    // the map, draws through the branch of lucide: the class of lucide, a stroke, and
    // not the fill that the branch of the SVG files puts in the style
    const notLucide = registry
      .filter(([, Icon]) => {
        const svg = draw(Icon).querySelector('svg');
        return (
          !svg?.classList.contains('lucide') ||
          !svg.hasAttribute('stroke') ||
          /fill/.test(svg.getAttribute('style') ?? '')
        );
      })
      .map(([name]) => name);
    expect(notLucide).toEqual([]);
  });

  test('a mapped icon draws a stroke', () => {
    const svg = draw(icons.NewIcon).querySelector('svg') as SVGSVGElement;
    expect(svg).toHaveAttribute('stroke');
    expect(svg.getAttribute('style') ?? '').not.toMatch(/fill/);
  });
});

describe('guards that pass before and after the swap', () => {
  test('a mapped icon keeps its element', () => {
    const {render} = rendererWith({});
    const asSpan = render(<icons.DeltaIcon />).container.querySelector(
      '[data-testid="delta-icon"]',
    );
    expect(asSpan?.tagName).toBe('SPAN');
    expect(asSpan).toHaveAttribute('aria-label', 'Delta Icon');

    const asButton = render(
      <icons.DeltaIcon onClick={testing.fn()} />,
    ).container.querySelector('[data-testid="delta-icon"]');
    expect(asButton?.tagName).toBe('BUTTON');
    expect(asButton).toBeEnabled();

    // no onClick and active={false}: a disabled ActionIcon, and not a span
    // (ReportTableRow.tsx:61)
    const asDisabled = render(
      <icons.DeltaIcon active={false} />,
    ).container.querySelector('[data-testid="delta-icon"]');
    expect(asDisabled?.tagName).toBe('BUTTON');
    expect(asDisabled).toBeDisabled();
  });

  test('name, ariaLabel, data-testid and title do not change', () => {
    const {render} = rendererWith({});
    const element = render(
      <icons.NewIcon data-testid="new-target" title="New Target" />,
    ).container.querySelector('[data-testid="new-target"]');
    expect(element).toHaveAttribute('title', 'New Target');
    expect(element).toHaveAttribute('aria-label', 'New Icon');
    expect(icons.NewIcon.displayName).toBe('NewIcon');
  });
});
