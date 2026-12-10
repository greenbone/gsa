/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  longDate,
  shortDate,
  dateTimeWithTimeZone,
  dateTimeWithTimeZoneObject,
  type DateInput,
  type DateTimeKey,
} from 'gmp/locale/date';

type FormatStorageKey =
  | typeof DATE_FORMAT_STORAGE_KEY
  | typeof TIME_FORMAT_STORAGE_KEY;

export const DATE_FORMAT_STORAGE_KEY = 'userInterfaceDateFormat';
export const TIME_FORMAT_STORAGE_KEY = 'userInterfaceTimeFormat';

const revisions: Record<FormatStorageKey, number> = {
  [DATE_FORMAT_STORAGE_KEY]: 0,
  [TIME_FORMAT_STORAGE_KEY]: 0,
};
const preferenceListeners = new Set<() => void>();

export const getDateTimeFormatRevision = (key: FormatStorageKey) =>
  revisions[key];

export const setDateTimeFormatPreference = (
  key: FormatStorageKey,
  value: string,
) => {
  localStorage.setItem(key, value);
  revisions[key] += 1;
  for (const listener of preferenceListeners) {
    listener();
  }
};

export const subscribeToDateTimeFormats = (listener: () => void) => {
  preferenceListeners.add(listener);
  return () => {
    preferenceListeners.delete(listener);
  };
};

export const getDateTimeFormatsSnapshot = () =>
  revisions[DATE_FORMAT_STORAGE_KEY] + revisions[TIME_FORMAT_STORAGE_KEY];

export const formattedUserSettingShortDate = (date: DateInput, tz?: string) => {
  const userInterfaceDateFormat = localStorage.getItem(DATE_FORMAT_STORAGE_KEY);

  return shortDate(date, tz, userInterfaceDateFormat as DateTimeKey);
};

export const formattedUserSettingLongDate = (date: DateInput, tz?: string) => {
  const userInterfaceDateFormat = localStorage.getItem(DATE_FORMAT_STORAGE_KEY);

  const userInterfaceTimeFormat = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);
  return longDate(
    date,
    tz,
    userInterfaceTimeFormat as DateTimeKey,
    userInterfaceDateFormat as DateTimeKey,
  );
};

export const formattedUserSettingDateTimeWithTimeZone = (
  date: DateInput,
  tz?: string,
) => {
  const userInterfaceDateFormat = localStorage.getItem(DATE_FORMAT_STORAGE_KEY);
  const userInterfaceTimeFormat = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);
  return dateTimeWithTimeZone(
    date,
    tz,
    userInterfaceTimeFormat as DateTimeKey,
    userInterfaceDateFormat as DateTimeKey,
  );
};

/**
 * Returns date and timezone as separate object properties
 * for display on separate lines
 *
 * @param date - The date to format
 * @param tz - The timezone
 * @returns Object with datetime and timezone properties or undefined
 */

export const formattedUserSettingDateTimeObject = (
  date: DateInput,
  tz?: string,
) => {
  const userInterfaceDateFormat = localStorage.getItem(DATE_FORMAT_STORAGE_KEY);
  const userInterfaceTimeFormat = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);

  return dateTimeWithTimeZoneObject(
    date,
    tz,
    userInterfaceTimeFormat as DateTimeKey,
    userInterfaceDateFormat as DateTimeKey,
  );
};
