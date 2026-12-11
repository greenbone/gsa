/* SPDX-FileCopyrightText: 2026 Greenbone AG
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
import {render} from 'web/testing';
import date from 'gmp/models/date';
import SessionObserver from 'web/components/observer/SessionObserver';

const mockUseSessionTimeout = testing.fn();
const ping = testing.fn();
const doLogout = testing.fn();
const session = {jwt: undefined as string | undefined, sessionTimeout: date()};

vi.mock('web/hooks/useSessionTimeout', () => ({
  __esModule: true,
  default: () => mockUseSessionTimeout(),
}));

vi.mock('web/hooks/useGmp', () => ({
  __esModule: true,
  default: () => ({user: {ping}, session, doLogout}),
}));

const now = date('2025-01-01T00:00:00Z');
const sessionTimeout = date(now).add(1, 'minute');

const renderObserver = () => render(<SessionObserver />);

describe('SessionObserver tests', () => {
  beforeEach(() => {
    testing.clearAllMocks();
    testing.useFakeTimers();
    testing.setSystemTime(now.toDate());
    mockUseSessionTimeout.mockReturnValue([sessionTimeout]);
    ping.mockResolvedValue(undefined);
    doLogout.mockResolvedValue(undefined);
    session.jwt = undefined;
    session.sessionTimeout = sessionTimeout;
  });

  afterEach(() => {
    testing.useRealTimers();
  });

  test('logs out a JWT session at the inactivity deadline without pinging', async () => {
    session.jwt = 'jwt';
    renderObserver();
    await testing.advanceTimersByTimeAsync(59999);
    expect(doLogout).not.toHaveBeenCalled();
    await testing.advanceTimersByTimeAsync(1);
    expect(doLogout).toHaveBeenCalledTimes(1);
    expect(ping).not.toHaveBeenCalled();
  });

  test('logs out a JWT session whose deadline has already passed', async () => {
    session.jwt = 'jwt';
    session.sessionTimeout = now.subtract(1, 'second');
    mockUseSessionTimeout.mockReturnValue([session.sessionTimeout]);
    renderObserver();
    await testing.advanceTimersByTimeAsync(0);
    expect(doLogout).toHaveBeenCalledTimes(1);
    expect(ping).not.toHaveBeenCalled();
  });

  test('does not log out a JWT session renewed in another tab', async () => {
    session.jwt = 'jwt';
    renderObserver();
    session.sessionTimeout = now.add(2, 'minutes');
    await testing.advanceTimersByTimeAsync(60 * 1000);
    expect(doLogout).not.toHaveBeenCalled();
    await testing.advanceTimersByTimeAsync(60 * 1000);
    expect(doLogout).toHaveBeenCalledTimes(1);
  });

  test('reschedules JWT logout when activity updates the deadline', async () => {
    session.jwt = 'jwt';
    const {rerender} = renderObserver();
    await testing.advanceTimersByTimeAsync(30 * 1000);
    session.sessionTimeout = now.add(2, 'minutes');
    mockUseSessionTimeout.mockReturnValue([session.sessionTimeout]);
    rerender(<SessionObserver />);
    await testing.advanceTimersByTimeAsync(30 * 1000);
    expect(doLogout).not.toHaveBeenCalled();
    await testing.advanceTimersByTimeAsync(60 * 1000);
    expect(doLogout).toHaveBeenCalledTimes(1);
  });

  test('cancels JWT logout when unmounted', async () => {
    session.jwt = 'jwt';
    const {unmount} = renderObserver();
    unmount();
    await testing.advanceTimersByTimeAsync(60 * 1000);
    expect(doLogout).not.toHaveBeenCalled();
  });

  test('should render nothing when the session timeout is not defined', () => {
    mockUseSessionTimeout.mockReturnValue([undefined]);

    const {element} = renderObserver();

    expect(element).toBeNull();
    expect(ping).not.toHaveBeenCalled();
  });

  test('should ping after the session timeout and delay', () => {
    renderObserver();

    testing.advanceTimersByTime(60 * 1000 + 4999);
    expect(ping).not.toHaveBeenCalled();

    testing.advanceTimersByTime(1);
    expect(ping).toHaveBeenCalledTimes(1);
  });

  test('should clear the ping timer when unmounted', () => {
    const {unmount} = renderObserver();

    unmount();
    testing.advanceTimersByTime(60 * 1000 + 5000);

    expect(ping).not.toHaveBeenCalled();
  });

  test('should ignore ping errors', async () => {
    ping.mockRejectedValue(new Error('session expired'));
    renderObserver();

    testing.advanceTimersByTime(60 * 1000 + 5000);

    await expect(Promise.resolve()).resolves.toBeUndefined();
    expect(ping).toHaveBeenCalledTimes(1);
  });
});
