/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {afterEach, describe, expect, test, testing} from '@gsa/testing';
import {
  DATE_FORMAT_STORAGE_KEY,
  TIME_FORMAT_STORAGE_KEY,
  formattedUserSettingDateTimeObject,
  formattedUserSettingDateTimeWithTimeZone,
  formattedUserSettingLongDate,
  formattedUserSettingShortDate,
  getDateTimeFormatRevision,
  setDateTimeFormatPreference,
  subscribeToDateTimeFormats,
} from 'web/utils/user-setting-time-date-formatters';

const date = '2024-06-15T13:45:00Z';

afterEach(() => {
  localStorage.clear();
});

describe('user setting date and time formatters', () => {
  test('uses the saved date format for short dates', () => {
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, 'wdmy');

    expect(formattedUserSettingShortDate(date, 'UTC')).toBe('15/06/2024');
  });

  test('uses saved date and time formats for long dates', () => {
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    localStorage.setItem(TIME_FORMAT_STORAGE_KEY, '12');

    expect(formattedUserSettingLongDate(date, 'UTC')).toContain('15 Jun 2024');
    expect(formattedUserSettingLongDate(date, 'UTC')).toContain('1:45 PM');
  });

  test('formats date and time with a timezone', () => {
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    localStorage.setItem(TIME_FORMAT_STORAGE_KEY, '24');

    expect(
      formattedUserSettingDateTimeWithTimeZone(date, 'UTC'),
    ).toContain('15 Jun 2024 13:45');
  });

  test('returns a separate datetime and timezone object', () => {
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    localStorage.setItem(TIME_FORMAT_STORAGE_KEY, '24');

    expect(formattedUserSettingDateTimeObject(date, 'UTC')).toMatchObject({
      datetime: expect.stringContaining('15 Jun 2024'),
      timezone: expect.any(String),
    });
  });

  test('notifies subscribers and increments revisions when preferences change', () => {
    const listener = testing.fn();
    const unsubscribe = subscribeToDateTimeFormats(listener);
    const dateRevision = getDateTimeFormatRevision(DATE_FORMAT_STORAGE_KEY);
    const timeRevision = getDateTimeFormatRevision(TIME_FORMAT_STORAGE_KEY);

    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    setDateTimeFormatPreference(TIME_FORMAT_STORAGE_KEY, '12');

    expect(localStorage.getItem(DATE_FORMAT_STORAGE_KEY)).toBe('wdmy');
    expect(localStorage.getItem(TIME_FORMAT_STORAGE_KEY)).toBe('12');
    expect(getDateTimeFormatRevision(DATE_FORMAT_STORAGE_KEY)).toBe(
      dateRevision + 1,
    );
    expect(getDateTimeFormatRevision(TIME_FORMAT_STORAGE_KEY)).toBe(
      timeRevision + 1,
    );
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wmdy');
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
