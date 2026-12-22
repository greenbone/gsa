/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useSyncExternalStore} from 'react';
import {
  getDateTimeFormatsSnapshot,
  subscribeToDateTimeFormats,
} from 'web/utils/user-setting-time-date-formatters';

const useDateTimeFormatPreferences = () =>
  useSyncExternalStore(subscribeToDateTimeFormats, getDateTimeFormatsSnapshot);

export default useDateTimeFormatPreferences;
