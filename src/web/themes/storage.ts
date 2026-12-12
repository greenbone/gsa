/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {isHexColor, normalizeHex} from 'web/themes/color';
import {
  BUILT_IN_THEMES,
  DEFAULT_THEME_ID,
  type BuiltInTheme,
} from 'web/themes/palettes';
import {
  PALETTE_FIELDS,
  type ThemePalette,
  type ThemeScheme,
} from 'web/themes/types';

export interface CustomTheme {
  id: string;
  name: string;
  scheme: ThemeScheme;
  palette: ThemePalette;
}

export interface ThemeState {
  version: 1;
  activeId: string;
  custom: CustomTheme[];
}

function validTheme(
  value: unknown,
): value is Omit<CustomTheme, 'id'> & {id?: unknown} {
  if (!value || typeof value !== 'object') return false;
  const {name, scheme, palette} = value as Partial<CustomTheme>;
  return (
    typeof name === 'string' &&
    name.length > 0 &&
    name.length <= 64 &&
    (scheme === 'light' || scheme === 'dark') &&
    !!palette &&
    typeof palette === 'object' &&
    !Array.isArray(palette) &&
    Object.keys(palette).length === PALETTE_FIELDS.length &&
    PALETTE_FIELDS.every(
      ({key}) => Object.hasOwn(palette, key) && isHexColor(palette[key]),
    )
  );
}

function normalizedPalette(palette: ThemePalette): ThemePalette {
  return Object.fromEntries(
    PALETTE_FIELDS.map(({key}) => [key, normalizeHex(palette[key])]),
  ) as unknown as ThemePalette;
}

export function loadThemeState(storage?: Storage): ThemeState {
  const fallback: ThemeState = {
    version: 1,
    activeId: DEFAULT_THEME_ID,
    custom: [],
  };
  try {
    const value = JSON.parse(
      (storage ?? globalThis.localStorage).getItem('gsa-theme') ?? 'null',
    );
    if (
      !value ||
      value.version !== 1 ||
      typeof value.activeId !== 'string' ||
      !Array.isArray(value.custom)
    )
      return fallback;
    const custom: CustomTheme[] = [];
    for (const item of value.custom) {
      if (
        validTheme(item) &&
        typeof item.id === 'string' &&
        item.id.length > 0
      ) {
        custom.push({
          id: item.id,
          name: item.name,
          scheme: item.scheme,
          palette: normalizedPalette(item.palette),
        });
      }
    }
    const state: ThemeState = {version: 1, activeId: value.activeId, custom};
    if (!findTheme(state, state.activeId)) state.activeId = DEFAULT_THEME_ID;
    return state;
  } catch {
    return fallback;
  }
}

export function saveThemeState(state: ThemeState, storage?: Storage): void {
  try {
    (storage ?? globalThis.localStorage).setItem(
      'gsa-theme',
      JSON.stringify(state),
    );
  } catch {
    // Storage can be unavailable or full.
  }
}

export function findTheme(
  state: ThemeState,
  id: string,
): BuiltInTheme | undefined {
  const builtin = BUILT_IN_THEMES.find(theme => theme.id === id);
  if (builtin) return builtin;
  const custom = state.custom.find(theme => theme.id === id);
  return custom ? {...custom, legacy: false} : undefined;
}

export function newCustomId(): string {
  return (
    'custom-' +
    Date.now().toString(36) +
    '-' +
    Math.random().toString(36).slice(2, 8)
  );
}

export function exportTheme(theme: CustomTheme | BuiltInTheme): string {
  const {name, scheme, palette} = theme;
  return JSON.stringify(
    {format: 'gsa-theme', version: 1, name, scheme, palette},
    null,
    2,
  );
}

export function importTheme(json: string): CustomTheme {
  try {
    const value = JSON.parse(json);
    if (
      !value ||
      value.format !== 'gsa-theme' ||
      value.version !== 1 ||
      !validTheme(value)
    )
      throw new Error('Invalid theme file');
    return {
      id: newCustomId(),
      name: value.name,
      scheme: value.scheme,
      palette: normalizedPalette(value.palette),
    };
  } catch {
    throw new Error('Invalid theme file');
  }
}
