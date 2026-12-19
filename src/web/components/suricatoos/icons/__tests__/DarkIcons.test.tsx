/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The mark of the icon in the default color (F3, §6.2 of the design): the
// DynamicIcon puts it on the icon of lucide drawn in the black of the upstream,
// and the theme paints that icon in the dark scheme only.

/// <reference types="node" />

import {type SVGProps} from 'react';
import {describe, expect, test, testing} from '@gsa/testing';
import {rendererWith, screen} from 'web/testing';
import fs from 'node:fs';
import path from 'node:path';
import {EditIcon, NewIcon, RefreshIcon} from 'web/components/icon';
import DynamicIcon from 'web/components/icon/DynamicIcon';
import SurToolbarContext from 'web/components/suricatoos/toolbar/sur-toolbar-context';
import {cssRules, winningValue} from 'web/testing/suricatoos-css';

const MARK = 'data-sur-icone-padrao';

const theme = cssRules(
  fs.readFileSync(
    path.join(process.cwd(), 'public/suricatoos-theme.css'),
    'utf8',
  ),
);

// The dark scheme on the root while `measure` runs. The provider of the tests
// writes its scheme (light) on the root when it mounts: the dark one goes on
// after the render.
const inDarkScheme = (measure: () => void) => {
  const root = document.documentElement;
  const before = root.getAttribute('data-mantine-color-scheme');
  root.setAttribute('data-mantine-color-scheme', 'dark');
  try {
    measure();
  } finally {
    if (before === null) {
      root.removeAttribute('data-mantine-color-scheme');
    } else {
      root.setAttribute('data-mantine-color-scheme', before);
    }
  }
};

describe('the mark of the icon in the default color', () => {
  test('an icon in the default color carries the attribute, static and as a button', () => {
    const {render} = rendererWith({});
    render(
      <>
        <EditIcon title="Edit static" />
        <EditIcon title="Edit button" onClick={testing.fn()} />
        <EditIcon active={false} title="Edit disabled" />
      </>,
    );
    const icons = screen.getAllByTestId('edit-icon');
    expect(icons.map(icon => icon.tagName)).toEqual([
      'SPAN',
      'BUTTON',
      'BUTTON',
    ]);
    expect(icons[2]).toBeDisabled();
    for (const icon of icons) {
      expect(icon).toHaveAttribute(MARK);
    }
  });

  // guard: passes before and after the change
  test('an icon with a color of its own is not marked by the DynamicIcon', () => {
    const {render} = rendererWith({});
    render(
      <>
        <RefreshIcon color="white" title="Renew static" />
        <RefreshIcon color="white" title="Renew" onClick={testing.fn()} />
      </>,
    );
    const icons = screen.getAllByTestId('refresh-ccw-icon');
    expect(icons.map(icon => icon.tagName)).toEqual(['SPAN', 'BUTTON']);
    for (const icon of icons) {
      expect(icon).not.toHaveAttribute(MARK);
    }
  });

  // guard: passes before and after the change
  test('the New of the toolbar of a list is not marked', () => {
    const {render} = rendererWith({});
    render(
      <SurToolbarContext.Provider value={true}>
        <NewIcon title="New Target" onClick={testing.fn()} />
      </SurToolbarContext.Provider>,
    );
    const button = screen.getByRole('button', {name: 'New Target'});
    expect(button).not.toHaveAttribute(MARK);
    expect(button.querySelector(`[${MARK}]`)).toBeNull();
  });

  test('the rules of the dark scheme reach the icons as drawn', () => {
    // in the order of the section 20 (the static icon, then the button), which
    // the test of the theme pins
    const selectors = theme
      .filter(rule => rule.selector.includes(MARK))
      .map(rule => rule.selector);
    expect(selectors.length).toBeGreaterThanOrEqual(2);
    const {render} = rendererWith({});
    render(
      <>
        <EditIcon title="Edit static" />
        <EditIcon title="Edit button" onClick={testing.fn()} />
      </>,
    );
    const [staticIcon, button] = screen.getAllByTestId('edit-icon');
    const svg = staticIcon.querySelector('svg') as SVGSVGElement;
    inDarkScheme(() => {
      expect(svg.matches(selectors[0])).toBe(true);
      expect(button.matches(selectors[1])).toBe(true);
      // with all the classes and attributes that Mantine gives the button, the
      // rules of the dark scheme still win
      expect(winningValue(theme, svg, 'stroke', {hover: false})).toBe(
        'var(--sur-text-dim)',
      );
      expect(winningValue(theme, button, 'color', {hover: false})).toBe(
        'var(--sur-text-dim)',
      );
    });
  });

  // guard: passes before and after the change
  test('an icon outside of lucide (the branch of the SVG) is not marked', () => {
    // only the logo of the appliance draws by this branch, with a fill
    const Drawing = (props: SVGProps<SVGSVGElement>) => <svg {...props} />;
    const {render} = rendererWith({});
    render(
      <>
        <DynamicIcon dataTestId="drawing-static" icon={Drawing} />
        <DynamicIcon
          dataTestId="drawing-button"
          icon={Drawing}
          onClick={testing.fn()}
        />
      </>,
    );
    for (const id of ['drawing-static', 'drawing-button']) {
      expect(screen.getByTestId(id)).not.toHaveAttribute(MARK);
    }
  });

  test('a disabled icon button as drawn keeps its gray under the mouse, on the fill of Mantine', () => {
    const {render} = rendererWith({});
    render(<EditIcon active={false} title="Edit disabled" />);
    const button = screen.getByTestId('edit-icon');
    expect(button).toBeDisabled();
    inDarkScheme(() => {
      for (const hover of [true, false]) {
        expect(
          winningValue(theme, button, 'color', {hover}),
          `hover: ${hover}`,
        ).toBe('var(--sur-icon-disabled)');
        expect(
          winningValue(theme, button, 'background', {hover}),
          `hover: ${hover}`,
        ).toBeUndefined();
      }
    });
  });

  test('an icon button that is loading is not painted as disabled', async () => {
    // the ActionIcon is disabled while it loads, and Mantine does not give it
    // the look of the disabled; the theme does not either
    const pending = new Promise<void>(() => undefined);
    const {render} = rendererWith({});
    const {userEvent} = render(
      <EditIcon title="Edit" onClick={() => pending} />,
    );
    const button = screen.getByTestId('edit-icon');
    await userEvent.click(button);
    expect(button).toHaveAttribute('data-loading');
    expect(button).toBeDisabled();
    inDarkScheme(() => {
      expect(winningValue(theme, button, 'color', {hover: false})).toBe(
        'var(--sur-text-dim)',
      );
      expect(
        winningValue(theme, button, 'background', {hover: false}),
      ).toBeUndefined();
    });
  });
});
