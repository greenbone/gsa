/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test} from '@gsa/testing';
import {rendererWith, screen} from 'web/testing';
import Capabilities from 'gmp/capabilities/capabilities';
import QuickActionsBar from 'web/components/suricatoos/QuickActionsBar';

describe('QuickActionsBar', () => {
  test('shows New scan when the operator may create tasks', () => {
    const {render} = rendererWith({
      capabilities: new Capabilities(['create_task', 'get_tasks']),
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
      capabilities: new Capabilities(['get_tasks']),
      router: true,
    });

    render(<QuickActionsBar />);

    expect(screen.queryByRole('link', {name: 'New scan'})).toBeNull();
    expect(screen.getByRole('link', {name: 'Reports'})).toBeInTheDocument();
  });
});
