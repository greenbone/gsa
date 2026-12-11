/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import Theme from 'web/utils/theme';

type TagStyle = {
  bg: string;
  color: string;
};

export type TagStyleName = 'green' | 'red' | 'blue' | 'gray';

const tagStyles: Record<TagStyleName, TagStyle> = {
  green: {
    bg: Theme.successSurface,
    color: Theme.accent,
  },
  red: {
    bg: Theme.errorSurface,
    color: Theme.errorText,
  },
  blue: {
    bg: Theme.infoSurface,
    color: Theme.infoText,
  },
  gray: {
    bg: Theme.surfaceSubtle,
    color: Theme.textSubtle,
  },
};

export default tagStyles;
