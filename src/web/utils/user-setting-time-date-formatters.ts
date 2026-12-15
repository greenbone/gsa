/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  longDate,
  shortDate,
  dateTimeWithTimeZone,
  dateTimeWithTimeZoneObject,
  SYSTEM_DEFAULT,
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
const formatKeys = [DATE_FORMAT_STORAGE_KEY, TIME_FORMAT_STORAGE_KEY] as const;
const formats: Record<FormatStorageKey, DateTimeKey> = {
  [DATE_FORMAT_STORAGE_KEY]: SYSTEM_DEFAULT,
  [TIME_FORMAT_STORAGE_KEY]: SYSTEM_DEFAULT,
};
let activeUsername: string | undefined;

const storageKey = (key: FormatStorageKey, username: string) =>
  `${key}:${username}`;

const updateFormat = (key: FormatStorageKey, value: string) => {
  formats[key] = value as DateTimeKey;
  revisions[key] += 1;
  for (const listener of preferenceListeners) {
    listener();
  }
};

export const initializeDateTimeFormats = (username: string | undefined) => {
  if (username === activeUsername) return;
  activeUsername = username;
  for (const key of formatKeys) {
    let value: string = SYSTEM_DEFAULT;
    if (username !== undefined) {
      try {
        value =
          localStorage.getItem(storageKey(key, username)) ?? SYSTEM_DEFAULT;
      } catch {
        // The server can still supply preferences when storage is unavailable.
      }
    }
    updateFormat(key, value);
  }
};

export const dateTimeFormatsBelongTo = (username: string | undefined) =>
  activeUsername === username;

export const syncDateTimeFormatsFromStorage = (event: StorageEvent) => {
  if (activeUsername === undefined) return;
  const username = activeUsername;
  const key = formatKeys.find(key => event.key === storageKey(key, username));
  if (key === undefined) return;
  let value: string;
  try {
    if (event.storageArea !== localStorage) return;
    // Read the latest value in case another write happened after this event.
    value = localStorage.getItem(storageKey(key, username)) ?? SYSTEM_DEFAULT;
  } catch {
    return;
  }
  if (formats[key] !== value) updateFormat(key, value);
};

export const getDateTimeFormatRevision = (key: FormatStorageKey) =>
  revisions[key];

export const setDateTimeFormatPreference = (
  key: FormatStorageKey,
  value: string,
) => {
  if (activeUsername !== undefined) {
    try {
      localStorage.setItem(storageKey(key, activeUsername), value);
    } catch {
      // The confirmed preference still applies in this tab.
    }
  }
  updateFormat(key, value);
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
  return shortDate(date, tz, formats[DATE_FORMAT_STORAGE_KEY]);
};

export const formattedUserSettingLongDate = (date: DateInput, tz?: string) => {
  return longDate(
    date,
    tz,
    formats[TIME_FORMAT_STORAGE_KEY],
    formats[DATE_FORMAT_STORAGE_KEY],
  );
};

export const formattedUserSettingDateTimeWithTimeZone = (
  date: DateInput,
  tz?: string,
) => {
  return dateTimeWithTimeZone(
    date,
    tz,
    formats[TIME_FORMAT_STORAGE_KEY],
    formats[DATE_FORMAT_STORAGE_KEY],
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
  return dateTimeWithTimeZoneObject(
    date,
    tz,
    formats[TIME_FORMAT_STORAGE_KEY],
    formats[DATE_FORMAT_STORAGE_KEY],
  );
};
