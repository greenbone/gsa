/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  testing,
} from '@gsa/testing';
import {fireEvent, rendererWith, screen} from 'web/testing';
import date from 'gmp/models/date';
import {createSession} from 'gmp/testing';
import SurSessionTimer from 'web/components/suricatoos/shell/SurSessionTimer';

const NOW = date('2024-01-01T12:00:00Z');

describe('SurSessionTimer', () => {
  beforeEach(() => {
    testing.useFakeTimers();
    testing.setSystemTime(NOW.toDate());
  });

  afterEach(() => {
    testing.useRealTimers();
  });

  test('shows the time left and renews the session by its button', () => {
    const renewSession = testing
      .fn()
      .mockResolvedValue({data: NOW.add(10, 'minutes')});
    const gmp = {
      isLoggingOut: () => false,
      session: createSession({sessionTimeout: NOW.add(5, 'minutes')}),
      user: {renewSession},
    };
    const {render} = rendererWith({gmp});
    render(<SurSessionTimer />);
    expect(screen.getByText('5:00')).toBeInTheDocument();
    const button = screen.getByRole('button', {name: 'Renew session timeout'});
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(button);
    expect(renewSession).toHaveBeenCalledTimes(1);
  });

  test('without a session timeout, only the button', () => {
    const gmp = {session: createSession(), user: {renewSession: testing.fn()}};
    const {render} = rendererWith({gmp});
    render(<SurSessionTimer />);
    expect(
      screen.getByRole('button', {name: 'Renew session timeout'}),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-sur-session-time]')).toBeNull();
  });
});
