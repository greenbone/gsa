/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/* Suricatoos: dates that the APIs of the Suricatoos pages send, shown with the
 * date utilities of the GSA, in the language of the UI. */

import date from 'gmp/models/date';
import {formattedUserSettingDateTimeWithTimeZone} from 'web/utils/user-setting-time-date-formatters';

/**
 * Date and time in the language and in the date/time format of the user, and
 * in the time zone `tz` when given (none: the wall clock of the value). A value
 * that is not a date is shown as it came, never as "Invalid Date".
 */
export const formatApiDate = (value: string, tz?: string): string => {
  const parsed = date(value);
  if (!parsed.isValid()) {
    return value;
  }
  return formattedUserSettingDateTimeWithTimeZone(parsed, tz) ?? value;
};

/**
 * How long ago, in the language of the UI ("há 5 minutos", "hace 5 minutos",
 * "5 minutes ago"). A time ahead of this clock counts as now; '—' when there is
 * no valid time.
 */
export const formatApiRelativeTime = (value: string): string => {
  if (!value) {
    return '—';
  }
  const parsed = date(value);
  if (!parsed.isValid()) {
    return '—';
  }
  const now = date();
  return (parsed.isAfter(now) ? now : parsed).fromNow();
};
