/* SPDX-FileCopyrightText: 2024 Greenbone AG
 * SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useEffect, useState} from 'react';
import {ActionIcon, Group, Text} from '@mantine/core';
import {RefreshCcw} from 'lucide-react';
import date, {type Date} from 'gmp/models/date';
import useSessionTimeout from 'web/hooks/useSessionTimeout';
import useTranslation from 'web/hooks/useTranslation';

// The time left as the clock of the GSA shows it (SessionTimer.tsx): minutes and
// seconds, and 00:00 when the session is over.
const timeLeftOf = (sessionTimeout: Date): string => {
  const duration = date.duration(sessionTimeout.diff(date()));
  if (duration.asSeconds() <= 0) {
    return '00:00';
  }
  return (
    Math.floor(duration.asMinutes()) +
    ':' +
    ('0' + duration.seconds()).slice(-2)
  );
};

/**
 * The clock of the session of the new header: the time left and the button that
 * renews the session, with the count of web/components/session-timer. The button
 * is named by aria-label and its icon is hidden from assistive technology: in
 * the old clock its name came out as the name of the icon ("Refresh CCW Icon").
 * Without a session timeout only the button shows.
 */
const SurSessionTimer = () => {
  const [_] = useTranslation();
  const [sessionTimeout, renewSession] = useSessionTimeout();
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const update = () =>
      setTimeLeft(sessionTimeout ? timeLeftOf(sessionTimeout) : '');
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [sessionTimeout]);

  return (
    <Group gap={4} wrap="nowrap">
      {timeLeft !== '' && (
        <Text component="span" data-sur-session-time size="sm">
          {timeLeft}
        </Text>
      )}
      <ActionIcon
        aria-label={_('Renew session timeout')}
        variant="subtle"
        onClick={() => void renewSession()}
      >
        <RefreshCcw aria-hidden="true" size={18} />
      </ActionIcon>
    </Group>
  );
};

export default SurSessionTimer;
