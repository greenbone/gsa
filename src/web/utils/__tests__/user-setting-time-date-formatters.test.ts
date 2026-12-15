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
import {
  DATE_FORMAT_STORAGE_KEY,
  TIME_FORMAT_STORAGE_KEY,
  dateTimeFormatsBelongTo,
  formattedUserSettingDateTimeObject,
  formattedUserSettingDateTimeWithTimeZone,
  formattedUserSettingLongDate,
  formattedUserSettingShortDate,
  getDateTimeFormatRevision,
  getDateTimeFormatsSnapshot,
  initializeDateTimeFormats,
  setDateTimeFormatPreference,
  subscribeToDateTimeFormats,
  syncDateTimeFormatsFromStorage,
} from 'web/utils/user-setting-time-date-formatters';

const date = '2024-06-15T13:45:00Z';
const username = 'alice';
const dateKey = `${DATE_FORMAT_STORAGE_KEY}:${username}`;
const timeKey = `${TIME_FORMAT_STORAGE_KEY}:${username}`;

beforeEach(() => {
  initializeDateTimeFormats(username);
});

afterEach(() => {
  initializeDateTimeFormats(undefined);
  localStorage.clear();
});

describe('user setting date and time formatters', () => {
  test('uses the saved date format for short dates', () => {
    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');

    expect(formattedUserSettingShortDate(date, 'UTC')).toBe('15/06/2024');
  });

  test('uses saved date and time formats for long dates', () => {
    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    setDateTimeFormatPreference(TIME_FORMAT_STORAGE_KEY, '12');

    expect(formattedUserSettingLongDate(date, 'UTC')).toContain('15 Jun 2024');
    expect(formattedUserSettingLongDate(date, 'UTC')).toContain('1:45 PM');
  });

  test('formats date and time with a timezone', () => {
    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    setDateTimeFormatPreference(TIME_FORMAT_STORAGE_KEY, '24');

    expect(formattedUserSettingDateTimeWithTimeZone(date, 'UTC')).toContain(
      '15 Jun 2024 13:45',
    );
  });

  test('returns a separate datetime and timezone object', () => {
    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    setDateTimeFormatPreference(TIME_FORMAT_STORAGE_KEY, '24');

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
    const snapshot = getDateTimeFormatsSnapshot();

    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    setDateTimeFormatPreference(TIME_FORMAT_STORAGE_KEY, '12');

    expect(localStorage.getItem(dateKey)).toBe('wdmy');
    expect(localStorage.getItem(timeKey)).toBe('12');
    expect(getDateTimeFormatRevision(DATE_FORMAT_STORAGE_KEY)).toBe(
      dateRevision + 1,
    );
    expect(getDateTimeFormatRevision(TIME_FORMAT_STORAGE_KEY)).toBe(
      timeRevision + 1,
    );
    expect(listener).toHaveBeenCalledTimes(2);
    expect(getDateTimeFormatsSnapshot()).toBe(snapshot + 2);

    unsubscribe();
    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wmdy');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  test('restores cached formats only for the matching account', () => {
    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, 'wdmy');

    initializeDateTimeFormats('bob');
    expect(dateTimeFormatsBelongTo(username)).toBe(false);
    expect(formattedUserSettingShortDate(date, 'UTC')).toBe('06/15/2024');

    initializeDateTimeFormats(username);
    expect(dateTimeFormatsBelongTo(username)).toBe(true);
    expect(formattedUserSettingShortDate(date, 'UTC')).toBe('15/06/2024');
  });

  test('falls back to memory when storage reads and writes fail', () => {
    const read = testing
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new DOMException('Storage disabled', 'SecurityError');
      });
    const write = testing
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('Storage full', 'QuotaExceededError');
      });
    const listener = testing.fn();
    const unsubscribe = subscribeToDateTimeFormats(listener);
    try {
      initializeDateTimeFormats('bob');
      expect(formattedUserSettingShortDate(date, 'UTC')).toBe('06/15/2024');
      listener.mockClear();
      setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');
      expect(formattedUserSettingShortDate(date, 'UTC')).toBe('15/06/2024');
      expect(listener).toHaveBeenCalledOnce();
    } finally {
      unsubscribe();
      read.mockRestore();
      write.mockRestore();
    }
  });

  test('updates from storage events only for the active account', () => {
    const listener = testing.fn();
    const unsubscribe = subscribeToDateTimeFormats(listener);
    const write = testing.spyOn(Storage.prototype, 'setItem');
    try {
      localStorage.setItem(dateKey, 'wdmy');
      write.mockClear();
      syncDateTimeFormatsFromStorage(
        new StorageEvent('storage', {
          key: `${DATE_FORMAT_STORAGE_KEY}:bob`,
          storageArea: localStorage,
        }),
      );
      expect(listener).not.toHaveBeenCalled();
      syncDateTimeFormatsFromStorage(
        new StorageEvent('storage', {key: dateKey, storageArea: localStorage}),
      );
      expect(formattedUserSettingShortDate(date, 'UTC')).toBe('15/06/2024');
      expect(listener).toHaveBeenCalledOnce();
      expect(write).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
      write.mockRestore();
    }
  });
});
