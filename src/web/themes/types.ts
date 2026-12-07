/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {_l, type LazyTranslate} from 'gmp/locale/lang';

export type ThemeScheme = 'light' | 'dark';

/** Editable colors of a theme, all lowercase #rrggbb. */
export interface ThemePalette {
  /** Page background */
  background: string;
  /** Panels and tables */
  surface: string;
  /** Hover and subtle fill */
  surfaceAlt: string;
  /** Borders */
  border: string;
  /** Text */
  text: string;
  /** Secondary text */
  textSecondary: string;
  /** Muted text and icons */
  textMuted: string;
  /** Accent */
  accent: string;
  /** Accent, soft */
  accentSoft: string;
  /** Accent, strong */
  accentStrong: string;
  /** Text on accent */
  onAccent: string;
  /** Links */
  link: string;
  /** Info highlight */
  info: string;
  /** Info background */
  infoSoft: string;
  /** Success */
  success: string;
  /** Warning */
  warning: string;
  /** Error */
  error: string;
  /** Error background */
  errorSoft: string;
  /** Neutral status */
  neutral: string;
  /** Severity: Critical */
  critical: string;
  /** Severity: High */
  high: string;
  /** Severity: Medium */
  medium: string;
  /** Severity: Low */
  low: string;
  /** Severity: Log */
  log: string;
}

/** Field order and labels for the theme editor. Labels are translated with _l(). */
export const PALETTE_FIELDS: ReadonlyArray<{
  key: keyof ThemePalette;
  label: LazyTranslate;
}> = [
  {key: 'background', label: _l('Page background')},
  {key: 'surface', label: _l('Panels and tables')},
  {key: 'surfaceAlt', label: _l('Hover and subtle fill')},
  {key: 'border', label: _l('Borders')},
  {key: 'text', label: _l('Text')},
  {key: 'textSecondary', label: _l('Secondary text')},
  {key: 'textMuted', label: _l('Muted text and icons')},
  {key: 'accent', label: _l('Accent')},
  {key: 'accentSoft', label: _l('Accent, soft')},
  {key: 'accentStrong', label: _l('Accent, strong')},
  {key: 'onAccent', label: _l('Text on accent')},
  {key: 'link', label: _l('Links')},
  {key: 'info', label: _l('Info highlight')},
  {key: 'infoSoft', label: _l('Info background')},
  {key: 'success', label: _l('Success')},
  {key: 'warning', label: _l('Warning')},
  {key: 'error', label: _l('Error')},
  {key: 'errorSoft', label: _l('Error background')},
  {key: 'neutral', label: _l('Neutral status')},
  {key: 'critical', label: _l('Severity: Critical')},
  {key: 'high', label: _l('Severity: High')},
  {key: 'medium', label: _l('Severity: Medium')},
  {key: 'low', label: _l('Severity: Low')},
  {key: 'log', label: _l('Severity: Log')},
];
