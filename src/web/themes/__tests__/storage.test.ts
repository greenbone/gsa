/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, beforeEach} from '@gsa/testing';
import {BUILT_IN_THEMES, DEFAULT_THEME_ID} from 'web/themes/palettes';
import {
  loadThemeState,
  saveThemeState,
  findTheme,
  newCustomId,
  exportTheme,
  importTheme,
  type CustomTheme,
  type ThemeState,
} from 'web/themes/storage';

const custom: CustomTheme = {
  id: 'custom-test',
  name: 'Test',
  scheme: 'dark',
  palette: BUILT_IN_THEMES[1].palette,
};
const state: ThemeState = {version: 1, activeId: custom.id, custom: [custom]};
const fallback = {version: 1, activeId: DEFAULT_THEME_ID, custom: []};

describe('theme storage', () => {
  beforeEach(() => localStorage.clear());
  test('round trips state and finds themes', () => {
    saveThemeState(state);
    expect(loadThemeState()).toEqual(state);
    expect(findTheme(state, custom.id)).toEqual({...custom, legacy: false});
    expect(findTheme(state, DEFAULT_THEME_ID)).toEqual(BUILT_IN_THEMES[0]);
    expect(findTheme(state, 'missing')).toBeUndefined();
    expect(newCustomId()).toMatch(/^custom-[a-z0-9]+-[a-z0-9]{0,6}$/);
  });
  test('falls back for corrupt JSON and invalid state', () => {
    for (const value of [
      '{',
      'null',
      '{}',
      '{"version":2}',
      '{"version":1,"activeId":1,"custom":[]}',
    ]) {
      localStorage.setItem('gsa-theme', value);
      expect(loadThemeState()).toEqual(fallback);
    }
  });
  test('drops invalid custom themes and resets unknown active ids', () => {
    for (const invalid of [
      {...custom, name: ''},
      {...custom, name: 'a'.repeat(65)},
      {...custom, scheme: 'invalid'},
      {...custom, palette: {...custom.palette, extra: '#fff'}},
      {...custom, id: 1},
    ]) {
      localStorage.setItem(
        'gsa-theme',
        JSON.stringify({...state, custom: [invalid]}),
      );
      expect(loadThemeState()).toEqual(fallback);
    }
    saveThemeState({...state, activeId: 'unknown'});
    expect(loadThemeState()).toEqual({...state, activeId: DEFAULT_THEME_ID});
  });
  test('imports exported palettes with fresh ids and normalized colors', () => {
    const imported = importTheme(exportTheme(custom));
    expect(imported).toEqual({...custom, id: imported.id});
    expect(imported.id).not.toBe(custom.id);
    const json = JSON.parse(exportTheme(custom));
    json.palette.accent = '#ABC';
    expect(importTheme(JSON.stringify(json)).palette.accent).toBe('#aabbcc');
  });
  test('rejects invalid imports', () => {
    for (const json of [
      '{',
      'null',
      '{}',
      JSON.stringify({...JSON.parse(exportTheme(custom)), format: 'other'}),
    ]) {
      expect(() => importTheme(json)).toThrow('Invalid theme file');
    }
  });
});
