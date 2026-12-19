/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test} from '@gsa/testing';
import {rendererWith, screen} from 'web/testing';
import Capabilities from 'gmp/capabilities/capabilities';
import QuickActionsBar from 'web/components/suricatoos/QuickActionsBar';

describe('QuickActionsBar', () => {
  test('shows New scan and Reports when the operator has both permissions', () => {
    const {render} = rendererWith({
      capabilities: new Capabilities([
        'create_task',
        'get_tasks',
        'get_reports',
      ]),
      router: true,
    });

    render(<QuickActionsBar />);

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
    const {render} = rendererWith({
      capabilities: new Capabilities(['get_tasks', 'get_reports']),
      router: true,
    });

    render(<QuickActionsBar />);

    expect(screen.queryByRole('link', {name: 'New scan'})).toBeNull();
    expect(screen.getByRole('link', {name: 'Reports'})).toBeInTheDocument();
  });

  test('hides Reports without report permission and shows no empty bar', () => {
    const {render} = rendererWith({
      capabilities: new Capabilities(['create_task', 'get_tasks']),
      router: true,
    });

    render(<QuickActionsBar />);

    expect(screen.getByRole('link', {name: 'New scan'})).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'Reports'})).toBeNull();
    expect(document.querySelector('[data-sur-quick-actions]')).not.toBeNull();
  });

  test('shows nothing without create task or report permission', () => {
    const {render} = rendererWith({
      capabilities: new Capabilities(['get_tasks']),
      router: true,
    });

    render(<QuickActionsBar />);

    expect(document.querySelector('[data-sur-quick-actions]')).toBeNull();
  });
});
