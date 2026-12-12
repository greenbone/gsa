/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {contrastRatio, mix, rgba} from 'web/themes/color';
import {type ThemePalette, type ThemeScheme} from 'web/themes/types';

export type ThemeToken = (typeof THEME_TOKENS)[number];

export const THEME_TOKENS = [
  'lightGreen',
  'green',
  'lightGray',
  'mediumDarkGray',
  'mediumGray',
  'darkGray',
  'white',
  'dialogGray',
  'inputBorderGray',
  'black',
  'loginButtonGray',
  'loginButtonHover',
  'lightRed',
  'mediumLightRed',
  'warningRed',
  'darkRed',
  'errorRed',
  'complianceYes',
  'complianceNo',
  'complianceIncomplete',
  'complianceUndefined',
  'lightBlue',
  'mediumBlue',
  'blue',
  'severityLowBlue',
  'severityWarnYellow',
  'severityClassLog',
  'severityClassLow',
  'severityClassMedium',
  'severityClassHigh',
  'severityClassCritical',
  'statusNewGreen',
  'statusRunGreen',
  'statusLogGray',
  'paleGreen',
  'darkGreen',
  'darkGreenTransparent',
  'progressTrack',
  'progressTextTrack',
  'progressTextWarn',
  'progressTextError',
  'progressTextLow',
  'progressTextNew',
  'progressTextRun',
  'progressTextLog',
  'severityTextCritical',
  'severityTextHigh',
  'severityTextMedium',
  'severityTextLow',
  'severityTextLog',
  'chartLabel',
  'diffAdded',
  'diffRemoved',
  'diffInfo',
  'icon',
] as const;

export function pickText(
  fill: string,
  palette: ThemePalette,
  scheme: ThemeScheme,
): string {
  const [darkText, lightText] =
    scheme === 'dark'
      ? [palette.surface, palette.text]
      : [palette.text, palette.surface];
  const candidates = [darkText, lightText, '#000000', '#ffffff'];
  let best = candidates[0];
  let bestContrast = -1;
  let bestTheme = false;
  for (const candidate of candidates) {
    const contrast =
      Math.floor(contrastRatio(fill, candidate) * 100 + 0.5) / 100;
    const theme = candidate === darkText || candidate === lightText;
    if (
      contrast > bestContrast ||
      (contrast === bestContrast && theme && !bestTheme)
    ) {
      best = candidate;
      bestContrast = contrast;
      bestTheme = theme;
    }
  }
  return best;
}

export function deriveTokens(
  p: ThemePalette,
  scheme: ThemeScheme,
): Record<ThemeToken, string> {
  const tokens: Record<ThemeToken, string> = {
    lightGreen: p.accentSoft,
    green: p.accent,
    lightGray: p.surfaceAlt,
    mediumDarkGray: mix(p.border, p.textMuted, 0.35),
    mediumGray: p.textMuted,
    darkGray: p.textSecondary,
    white: p.surface,
    dialogGray: p.background,
    inputBorderGray: p.border,
    black: p.text,
    loginButtonGray: p.surfaceAlt,
    loginButtonHover: p.border,
    lightRed: p.errorSoft,
    mediumLightRed: mix(p.errorSoft, p.error, 0.45),
    warningRed: p.error,
    darkRed: p.error,
    errorRed: p.error,
    complianceYes: p.success,
    complianceNo: p.error,
    complianceIncomplete: p.warning,
    complianceUndefined: p.neutral,
    lightBlue: p.infoSoft,
    mediumBlue: p.info,
    blue: p.link,
    severityLowBlue: p.low,
    severityWarnYellow: p.warning,
    severityClassLog: p.log,
    severityClassLow: p.low,
    severityClassMedium: p.medium,
    severityClassHigh: p.high,
    severityClassCritical: p.critical,
    statusNewGreen: p.success,
    statusRunGreen: p.success,
    statusLogGray: p.neutral,
    paleGreen: p.success,
    darkGreen: p.accentStrong,
    darkGreenTransparent: rgba(p.accentStrong, 0.8),
    progressTrack: p.border,
    progressTextTrack: pickText(p.border, p, scheme),
    progressTextWarn: pickText(p.warning, p, scheme),
    progressTextError: pickText(p.error, p, scheme),
    progressTextLow: pickText(p.low, p, scheme),
    progressTextNew: pickText(p.success, p, scheme),
    progressTextRun: pickText(p.success, p, scheme),
    progressTextLog: pickText(p.neutral, p, scheme),
    severityTextCritical: pickText(p.critical, p, scheme),
    severityTextHigh: pickText(p.high, p, scheme),
    severityTextMedium: pickText(p.medium, p, scheme),
    severityTextLow: pickText(p.low, p, scheme),
    severityTextLog: pickText(p.log, p, scheme),
    chartLabel: p.text,
    diffAdded: mix(p.surface, p.success, 0.18),
    diffRemoved: mix(p.surface, p.error, 0.18),
    diffInfo: p.textMuted,
    icon: p.textSecondary,
  };
  return Object.fromEntries(
    Object.entries(tokens).map(([key, value]) => [
      key,
      value.startsWith('#') ? value.toLowerCase() : value,
    ]),
  ) as Record<ThemeToken, string>;
}

export function mantineVariables(
  p: ThemePalette,
  scheme: ThemeScheme,
): Record<string, string> {
  const m: Record<string, string> = {
    '--mantine-color-body': p.background,
    '--mantine-color-text': p.text,
    '--mantine-color-dimmed': p.textMuted,
    '--mantine-color-placeholder': p.textMuted,
    '--mantine-color-default': p.surface,
    '--mantine-color-default-hover': p.surfaceAlt,
    '--mantine-color-default-color': p.text,
    '--mantine-color-default-border': p.border,
    '--mantine-color-anchor': p.link,
    '--mantine-primary-color-filled': p.accent,
    '--mantine-primary-color-filled-hover': mix(p.accent, p.accentStrong, 0.3),
    '--mantine-primary-color-light': mix(p.surface, p.accent, 0.15),
    '--mantine-primary-color-light-hover': mix(p.surface, p.accent, 0.25),
    '--mantine-primary-color-light-color': p.accent,
    '--mantine-primary-color-contrast': p.onAccent,
    '--color-ci-primary': p.accent,
    '--link-color': p.link,
    '--link-color-hover': p.accentStrong,
    '--background-color-white': p.surface,
    '--text-color-black': p.text,
    '--text-color-bright': p.textMuted,
    '--border-color-bright': p.border,
  };
  const [lightEnd, darkEnd] =
    scheme === 'dark' ? [p.text, p.background] : [p.surface, p.text];
  const green = [
    ...[0.94, 0.75, 0.55, 0.35, 0.15].map(t => mix(p.accent, lightEnd, t)),
    p.accent,
    ...[0.15, 0.35, 0.55, 0.84].map(t => mix(p.accent, darkEnd, t)),
  ];
  green.forEach((color, i) => {
    m[`--mantine-color-green-${i}`] = color;
  });
  const gray =
    scheme === 'dark'
      ? [
          p.text,
          p.textSecondary,
          mix(p.textSecondary, p.textMuted, 0.5),
          p.textMuted,
          mix(p.textMuted, p.border, 0.5),
          mix(p.textMuted, p.border, 0.75),
          p.border,
          mix(p.border, p.surfaceAlt, 0.5),
          p.surfaceAlt,
          p.surface,
        ]
      : [
          mix(p.surface, p.surfaceAlt, 0.5),
          p.surfaceAlt,
          mix(p.surfaceAlt, p.border, 0.5),
          p.border,
          mix(p.border, p.textMuted, 0.5),
          p.textMuted,
          mix(p.textMuted, p.textSecondary, 0.5),
          p.textSecondary,
          mix(p.textSecondary, p.text, 0.5),
          p.text,
        ];
  gray.forEach((color, i) => {
    m[`--mantine-color-gray-${i}`] = color;
  });
  if (scheme === 'dark') {
    const ramp = [
      p.text,
      p.textSecondary,
      p.textMuted,
      mix(p.textMuted, p.border, 0.5),
      p.border,
      mix(p.border, p.surfaceAlt, 0.5),
      p.surfaceAlt,
      p.surface,
      p.background,
      mix(p.background, '#000000', 0.4),
    ];
    ramp.forEach((color, i) => {
      m[`--mantine-color-dark-${i}`] = color;
    });
  }
  return Object.fromEntries(
    Object.entries(m).map(([key, value]) => [key, value.toLowerCase()]),
  );
}
