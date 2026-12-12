/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import {
  contrastRatio,
  mix,
  normalizeHex,
  hexToRgb,
  rgbToHex,
  relativeLuminance,
  rgba,
  isHexColor,
} from 'web/themes/color';

describe('color', () => {
  test('uses the reference color formulas', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21);
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(hexToRgb('#fff')).toEqual([1, 1, 1]);
    expect(rgbToHex([-1, 0.5, 2])).toBe('#0080ff');
    expect(relativeLuminance('#000')).toBe(0);
    expect(rgba('#ABC', 0.8)).toBe('rgba(170, 187, 204, 0.8)');
    expect(isHexColor('#aBc123')).toBe(true);
    expect(isHexColor('#abcd')).toBe(false);
    expect(isHexColor(123)).toBe(false);
  });
});
