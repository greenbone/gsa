/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {ensureDate} from 'gmp/locale/date';
import {type Date} from 'gmp/models/date';
import {isDefined, hasValue} from 'gmp/utils/identity';
import useDateTimeFormatPreferences from 'web/hooks/useDateTimeFormatPreferences';
import useTranslation from 'web/hooks/useTranslation';
import useUserTimezone from 'web/hooks/useUserTimezone';
import {
  formattedUserSettingDateTimeWithTimeZone,
  formattedUserSettingDateTimeObject,
} from 'web/utils/user-setting-time-date-formatters';

interface DateTimeProps {
  date?: Date | string;
  formatter?: (date: Date, timezone?: string) => string | undefined;
  timezone?: string;
  showTimezoneAsSeparateLine?: boolean;
}

const DateTime = ({
  formatter = formattedUserSettingDateTimeWithTimeZone,
  timezone,
  date,
  showTimezoneAsSeparateLine = false,
}: DateTimeProps) => {
  const [_] = useTranslation();
  useDateTimeFormatPreferences();
  const [userTimezone] = useUserTimezone();

  date = ensureDate(date);
  if (!hasValue(timezone)) {
    timezone = userTimezone;
  }

  if (!isDefined(date) || !date.isValid()) {
    return <p>{_('Invalid or no date available')}</p>;
  }

  if (showTimezoneAsSeparateLine) {
    const formattedDate = formattedUserSettingDateTimeObject(date, timezone);

    if (!formattedDate) {
      return null;
    }

    return (
      <div title={`${formattedDate.datetime} ${formattedDate.timezone}`}>
        <p>{formattedDate.datetime}</p>
        <p>{formattedDate.timezone}</p>
      </div>
    );
  }

  const formattedDate = formatter(date, timezone);

  return <span title={formattedDate}>{formattedDate}</span>;
};

export default DateTime;
