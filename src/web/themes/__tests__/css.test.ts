/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, afterEach} from '@gsa/testing';
import {applyThemeCss, themeCss} from 'web/themes/css';
import {BUILT_IN_THEMES} from 'web/themes/palettes';

describe('theme CSS', () => {
  afterEach(() => applyThemeCss(undefined));
  test('applies and updates dark themes, then removes legacy CSS', () => {
    const dark = BUILT_IN_THEMES[1];
    applyThemeCss(dark);
    expect(document.getElementById('gsa-theme')?.textContent).toBe(
      themeCss(dark.palette, dark.scheme),
    );
    expect(document.documentElement.getAttribute('data-gsa-theme')).toBe(
      dark.id,
    );
    applyThemeCss(BUILT_IN_THEMES[2]);
    expect(document.querySelectorAll('#gsa-theme')).toHaveLength(1);
    expect(document.documentElement.getAttribute('data-gsa-theme')).toBe(
      BUILT_IN_THEMES[2].id,
    );
    applyThemeCss(BUILT_IN_THEMES[0]);
    expect(document.getElementById('gsa-theme')).toBeNull();
    expect(document.documentElement.hasAttribute('data-gsa-theme')).toBe(false);
  });
  test('uses the doubled selector and all GSA declarations', () => {
    const theme = BUILT_IN_THEMES[1];
    expect(themeCss(theme.palette, theme.scheme)).toContain(
      ':root[data-gsa-theme][data-gsa-theme]',
    );
    expect(themeCss(theme.palette, theme.scheme)).toContain('--gsa-black:');
    applyThemeCss(theme);
    applyThemeCss(undefined);
    expect(document.getElementById('gsa-theme')).toBeNull();
    expect(document.documentElement.hasAttribute('data-gsa-theme')).toBe(false);
  });
});
