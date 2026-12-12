/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import fixture from 'web/themes/__tests__/derived-fixture.json';
import {checkPalette} from 'web/themes/check';
import {
  deriveTokens,
  mantineVariables,
  THEME_TOKENS,
  pickText,
} from 'web/themes/derive';
import {BUILT_IN_THEMES} from 'web/themes/palettes';

describe('theme derivation', () => {
  for (const theme of BUILT_IN_THEMES) {
    if (theme.legacy) continue;
    test(`${theme.id} matches the reference`, () => {
      const expected = fixture[theme.id as keyof typeof fixture];
      const tokens = deriveTokens(theme.palette, theme.scheme);
      for (const token of THEME_TOKENS) {
        expect(tokens[token], `${theme.id}/${token}`).toBe(
          expected.tokens[token],
        );
      }
      expect(tokens).toEqual(expected.tokens);
      expect(Object.keys(tokens)).toEqual(THEME_TOKENS);
      expect(mantineVariables(theme.palette, theme.scheme)).toEqual(
        expected.mantine,
      );
      expect(checkPalette(theme.palette, theme.scheme)).toEqual([]);
      expect(pickText(theme.palette.border, theme.palette, theme.scheme)).toBe(
        tokens.progressTextTrack,
      );
    });
  }
});
