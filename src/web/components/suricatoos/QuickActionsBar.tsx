/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {Group, Paper} from '@mantine/core';
import {FileText, Radar} from 'lucide-react';
import {Link} from 'react-router';
import styled from 'styled-components';
import useCapabilities from 'web/hooks/useCapabilities';
import useTranslation from 'web/hooks/useTranslation';

const QuickActionLink = styled(Link)`
  align-items: center;
  display: inline-flex;
  font-size: 0.875rem;
  font-weight: 600;
  gap: 6px;
  text-decoration: none;
  white-space: nowrap;

  &:link,
  &:visited,
  &:hover,
  &:focus {
    color: var(--mantine-color-anchor);
  }

  &:hover {
    text-decoration: underline;
  }
`;

/**
 * Shortcut bar for the start page: the tasks operators do most often from
 * the dashboard. "New scan" opens the task list with the new task dialog
 * already open; each shortcut shows only with its permission.
 */
const QuickActionsBar = () => {
  const [_] = useTranslation();
  const capabilities = useCapabilities();
  const mayCreateTask = capabilities.mayCreate('task');
  const maySeeReports = capabilities.mayAccess('report');
  if (!mayCreateTask && !maySeeReports) {
    return null;
  }
  return (
    <Paper withBorder data-sur-quick-actions="" mb="md" p="sm" radius="md">
      <Group align="center" gap="md" wrap="wrap">
        <strong>{_('Quick actions')}</strong>
        {mayCreateTask && (
          <QuickActionLink data-sur-quick-action="new-scan" to="/tasks?new=1">
            <Radar aria-hidden="true" size={16} />
            {_('New scan')}
          </QuickActionLink>
        )}
        {maySeeReports && (
          <QuickActionLink data-sur-quick-action="reports" to="/reports">
            <FileText aria-hidden="true" size={16} />
            {_('Reports')}
          </QuickActionLink>
        )}
      </Group>
    </Paper>
  );
};

export default QuickActionsBar;
