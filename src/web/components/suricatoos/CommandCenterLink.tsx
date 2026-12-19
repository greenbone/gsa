/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {Anchor} from '@mantine/core';
import {ShieldCheck} from 'lucide-react';
import useTranslation from 'web/hooks/useTranslation';
import {COMMAND_CENTER_URL} from 'web/utils/suricatoos-links';

interface CommandCenterLinkProps {
  label?: string;
}

/**
 * Link to the Command Center of Reports. It opens in a new tab so the operator
 * keeps the scanner page where it was.
 */
const CommandCenterLink = ({label}: CommandCenterLinkProps) => {
  const [_] = useTranslation();
  const text = label ?? _('Central de Comandos');
  return (
    <Anchor
      data-sur-command-center=""
      href={COMMAND_CENTER_URL}
      rel="noopener noreferrer"
      size="sm"
      style={{
        alignItems: 'center',
        display: 'inline-flex',
        fontWeight: 600,
        gap: 6,
        whiteSpace: 'nowrap',
      }}
      target="_blank"
    >
      <ShieldCheck aria-hidden="true" size={16} />
      {text}
    </Anchor>
  );
};

export default CommandCenterLink;
