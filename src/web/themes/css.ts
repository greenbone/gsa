/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {deriveTokens, mantineVariables, THEME_TOKENS} from 'web/themes/derive';
import {type ThemePalette, type ThemeScheme} from 'web/themes/types';

export function themeCss(palette: ThemePalette, scheme: ThemeScheme): string {
  const tokens = deriveTokens(palette, scheme);
  const declarations = THEME_TOKENS.map(
    token => `  --gsa-${token}: ${tokens[token]};`,
  );
  for (const [key, value] of Object.entries(
    mantineVariables(palette, scheme),
  )) {
    declarations.push(`  ${key}: ${value};`);
  }
  return `:root[data-gsa-theme][data-gsa-theme] {\n${declarations.join('\n')}\n}`;
}

export function applyThemeCss(
  theme:
    | {id: string; legacy: boolean; scheme: ThemeScheme; palette: ThemePalette}
    | undefined,
  doc = document,
): void {
  let style = doc.getElementById('gsa-theme');
  if (!theme || theme.legacy) {
    style?.remove();
    doc.documentElement.removeAttribute('data-gsa-theme');
    return;
  }
  if (!style) {
    style = doc.createElement('style');
    style.id = 'gsa-theme';
    doc.head.appendChild(style);
  }
  style.textContent = themeCss(theme.palette, theme.scheme);
  doc.documentElement.setAttribute('data-gsa-theme', theme.id);
}
