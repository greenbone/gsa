/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  ActionIcon,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import {Moon, Sun} from 'lucide-react';
import useTranslation from 'web/hooks/useTranslation';

/**
 * The switch of the color scheme of the new header. The one of the ui-lib
 * (ThemeSwitch) has a name in a language of its own (English); this one is named
 * in the language of the page. Mantine toggles from "auto" too.
 */
const SurThemeSwitch = () => {
  const [_] = useTranslation();
  const {toggleColorScheme} = useMantineColorScheme();
  const computed = useComputedColorScheme('light');
  const Icon = computed === 'dark' ? Sun : Moon;
  return (
    <ActionIcon
      aria-label={_('Switch color theme')}
      variant="subtle"
      onClick={toggleColorScheme}
    >
      <Icon aria-hidden="true" size={18} />
    </ActionIcon>
  );
};

export default SurThemeSwitch;
