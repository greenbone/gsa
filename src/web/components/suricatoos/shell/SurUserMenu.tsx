/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useCallback} from 'react';
import {Group, Menu, Text, UnstyledButton} from '@mantine/core';
import {ChevronDown} from 'lucide-react';
import {Link, useLocation, useNavigate} from 'react-router';
import {type NavItem} from 'web/components/suricatoos/navigation/build-nav';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import useUserName from 'web/hooks/useUserName';
import useUserTimezone from 'web/hooks/useUserTimezone';
import {saveLastVisitedPage} from 'web/utils/user-last-visited-page';

/**
 * The menu of the user of the new header (§6.3): Settings, the time zone (a line,
 * not an item), the items the map sends here (the trash) and Logout. It opens by
 * a button, so by the keyboard too (the one of the ui-lib only opened on hover).
 * Logout is the one of the old header: it saves the page the user was on, logs
 * out and goes to the login.
 */
const SurUserMenu = ({items}: {items: NavItem[]}) => {
  const [_] = useTranslation();
  const gmp = useGmp();
  const username = useUserName();
  const [timezone] = useUserTimezone();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = useCallback(() => {
    if (username) {
      saveLastVisitedPage(
        username,
        `${location.pathname}${location.search ?? ''}`,
      );
    }
    void gmp.doLogout().then(() => navigate('/login?type=logout'));
  }, [gmp, navigate, username, location]);

  return (
    <Menu withinPortal position="bottom-end">
      <Menu.Target>
        <UnstyledButton data-sur-user-menu>
          <Group gap={6} wrap="nowrap">
            <Text component="span" size="sm">
              {username}
            </Text>
            <ChevronDown aria-hidden="true" size={16} />
          </Group>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item component={Link} to="/usersettings">
          {_('Settings')}
        </Menu.Item>
        <Menu.Label>{_('Timezone')}</Menu.Label>
        <Text data-sur-timezone pb="xs" px="sm" size="sm">
          {timezone}
        </Text>
        {items.map(item => (
          <Menu.Item key={item.to} component={Link} to={item.to}>
            {String(item.label)}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Item onClick={handleLogout}>{_('Logout')}</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};

export default SurUserMenu;
