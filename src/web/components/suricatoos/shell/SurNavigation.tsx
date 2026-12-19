/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useState} from 'react';
import {NavLink} from '@mantine/core';
import {Link} from 'react-router';
import {
  type NavEntry,
  type NavItem,
  type NavTree,
} from 'web/components/suricatoos/navigation/build-nav';

// An item: the current page is not a link (as in the ui-lib, only when it is both
// active and the exact path); a detail of a list keeps the link to the list,
// marked as active; the external item is a plain link; the others go by the
// router. The icon is a drawing: assistive technology skips it.
const NavItemLink = ({item, withIcon}: {item: NavItem; withIcon: boolean}) => {
  const Icon = withIcon ? item.icon : undefined;
  const common = {
    'data-sur-nav-item': '',
    label: String(item.label),
    leftSection: Icon ? <Icon aria-hidden="true" size={18} /> : undefined,
  };
  if (item.active && item.isPathMatch) {
    return <NavLink {...common} active aria-current="page" component="span" />;
  }
  if (item.isExternal) {
    return (
      <NavLink {...common} active={item.active} component="a" href={item.to} />
    );
  }
  return (
    <NavLink {...common} active={item.active} component={Link} to={item.to} />
  );
};

// A group is a button (a NavLink without one is an <a> without href: no role of
// link, out of the order of tabulation), open when it holds the page in use.
const NavGroup = ({entry}: {entry: Extract<NavEntry, {kind: 'group'}>}) => {
  const [opened, setOpened] = useState(() =>
    entry.items.some(item => item.active),
  );
  const Icon = entry.icon;
  return (
    <NavLink
      aria-expanded={opened}
      component="button"
      data-sur-nav-item=""
      label={String(entry.label)}
      leftSection={<Icon aria-hidden="true" size={18} />}
      opened={opened}
      type="button"
      onChange={setOpened}
    >
      {entry.items.map(item => (
        <NavItemLink key={item.to} item={item} withIcon={false} />
      ))}
    </NavLink>
  );
};

/**
 * The side navigation of the new shell, from the tree of buildNav(). The shell
 * draws it again at each route (a key), as the ui-lib does, so the group of the
 * page in use opens.
 */
const SurNavigation = ({tree}: {tree: NavTree}) => (
  <div data-sur-nav="">
    {tree.entries.map(entry =>
      entry.kind === 'link' ? (
        <NavItemLink key={entry.item.to} item={entry.item} withIcon={true} />
      ) : (
        <NavGroup key={entry.key} entry={entry} />
      ),
    )}
  </div>
);

export default SurNavigation;
