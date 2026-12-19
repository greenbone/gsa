/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test} from '@gsa/testing';
import {rendererWith, screen} from 'web/testing';
import Capabilities from 'gmp/capabilities/capabilities';
import QuickActionsBar from 'web/components/suricatoos/QuickActionsBar';
import {cssRules, selectorItems} from 'web/testing/suricatoos-css';

type Capability = NonNullable<
  ConstructorParameters<typeof Capabilities>[0]
>[number];

const renderBar = (...capabilities: Capability[]) => {
  const {render} = rendererWith({
    capabilities: new Capabilities(capabilities),
    router: true,
  });
  render(<QuickActionsBar />);
};

describe('QuickActionsBar', () => {
  test('shows New scan and Reports when the operator has both permissions', () => {
    renderBar('create_task', 'get_tasks', 'get_reports');

    expect(screen.getByRole('link', {name: 'New scan'})).toHaveAttribute(
      'href',
      '/tasks?new=1',
    );
    expect(screen.getByRole('link', {name: 'Reports'})).toHaveAttribute(
      'href',
      '/reports',
    );
  });

  test('hides New scan without create task permission', () => {
    renderBar('get_tasks', 'get_reports');

    expect(screen.queryByRole('link', {name: 'New scan'})).toBeNull();
    expect(screen.getByRole('link', {name: 'Reports'})).toBeInTheDocument();
  });

  test('hides Reports without report permission and keeps New scan', () => {
    renderBar('create_task', 'get_tasks');

    expect(screen.getByRole('link', {name: 'New scan'})).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'Reports'})).toBeNull();
    expect(document.querySelector('[data-sur-quick-actions]')).not.toBeNull();
  });

  test('shows nothing without create task or report permission', () => {
    renderBar('get_tasks');

    expect(document.querySelector('[data-sur-quick-actions]')).toBeNull();
  });

  test('uses the anchor text color in every link state', () => {
    renderBar('create_task', 'get_tasks', 'get_reports');
    const link = screen.getByRole('link', {name: 'New scan'});
    const rules = cssRules(
      [...document.head.querySelectorAll('style')]
        .map(style => style.textContent ?? '')
        .join('\n'),
    );
    const colorsFor = (state: string) =>
      rules.flatMap(rule => {
        const matches = selectorItems(rule.selector).some(item =>
          [...link.classList].some(name => item === `.${name}${state}`),
        );
        return matches
          ? rule.declarations
              .filter(declaration => declaration.prop === 'color')
              .map(declaration => declaration.value)
          : [];
      });

    for (const state of [':link', ':visited', ':hover', ':focus']) {
      expect(colorsFor(state), state).toContain('var(--mantine-color-anchor)');
    }
  });
});
