/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {Group} from '@mantine/core';
import {Link} from 'react-router';
import getLogo from 'web/components/structure/GetLogo';
import LanguageSwitch from 'web/components/structure/LanguageSwitch';
import CommandCenterLink from 'web/components/suricatoos/CommandCenterLink';
import {type NavItem} from 'web/components/suricatoos/navigation/build-nav';
import SurSessionTimer from 'web/components/suricatoos/shell/SurSessionTimer';
import SurThemeSwitch from 'web/components/suricatoos/shell/SurThemeSwitch';
import SurUserMenu from 'web/components/suricatoos/shell/SurUserMenu';
import useGmp from 'web/hooks/useGmp';
import {type ApplianceLogo} from 'web/utils/appliance-data';
import {productName} from 'web/utils/suricatoos-product';

/**
 * The header of the new shell, inside the header of the AppShell (which is the
 * one landmark of the kind): the logo, a link to the start page named by the name
 * of the product, as in the old header; then, in this order, which is the one of
 * tabulation, the language, the color scheme, the clock of the session and the
 * menu of the user. No button of the manual (§10, item 3).
 */
const SurHeader = ({userItems}: {userItems: NavItem[]}) => {
  const gmp = useGmp();
  const product = productName(gmp?.settings);
  const logo = getLogo(gmp?.settings?.vendorLabel as ApplianceLogo);
  return (
    <Group h="100%" justify="space-between" px="md" wrap="nowrap">
      <Group gap="lg" wrap="nowrap">
        <Link data-sur-brand="" to="/dashboards">
          <span
            aria-label={product}
            role="img"
            style={{display: 'inline-flex'}}
          >
            {logo}
          </span>
        </Link>
        <CommandCenterLink />
      </Group>
      <Group gap="xs" wrap="nowrap">
        <LanguageSwitch />
        <SurThemeSwitch />
        <SurSessionTimer />
        <SurUserMenu items={userItems} />
      </Group>
    </Group>
  );
};

export default SurHeader;
