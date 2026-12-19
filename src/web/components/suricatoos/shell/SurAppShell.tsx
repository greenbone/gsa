/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {AppShell} from '@mantine/core';
import {useLocation} from 'react-router';
import {useMenuPoints} from 'web/components/menu/Menu';
import FeedSyncNotification from 'web/components/notification/FeedSyncNotification/FeedSyncNotification';
import {buildNav} from 'web/components/suricatoos/navigation/build-nav';
import SurHeader from 'web/components/suricatoos/shell/SurHeader';
import SurNavigation from 'web/components/suricatoos/shell/SurNavigation';

/**
 * The shell of the fork, on the AppShell of Mantine (docs/gsa-identidade-design.md,
 * §6.2), in place of the AppHeader and the AppNavigation of the ui-lib. The
 * AppShell draws the header, the navigation and the main landmarks. The tree of
 * the navigation is made here, inside the providers of the capabilities and of
 * the keys of resource that the Page mounts. The navigation is always open
 * (breakpoint 0), as today; the page scrolls with the window, and the navigation
 * on its own.
 */
const SurAppShell = ({children}: {children: React.ReactNode}) => {
  const location = useLocation();
  const tree = buildNav(useMenuPoints());
  return (
    <AppShell
      data-sur-shell=""
      header={{height: 48}}
      navbar={{width: 250, breakpoint: 0}}
      padding={15}
    >
      <AppShell.Header>
        <SurHeader userItems={tree.user} />
      </AppShell.Header>
      <AppShell.Navbar>
        <SurNavigation key={location.pathname} tree={tree} />
      </AppShell.Navbar>
      <AppShell.Main>
        <FeedSyncNotification />
        {children}
      </AppShell.Main>
    </AppShell>
  );
};

export default SurAppShell;
