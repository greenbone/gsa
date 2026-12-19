/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/* Suricatoos: the colors of the text and of the surfaces of the screens of the
 * patch. Each one is a custom property of the theme (public/suricatoos-theme.css),
 * which has a value for the light and another for the dark scheme, so the page
 * follows the scheme. The fallback of each var() is the value of the light
 * scheme, for a page that the theme does not reach (the test suricatoosContrast
 * keeps the fallbacks equal to the theme). The text colors (text, dimText,
 * dangerText) read on every surface of the theme with 4.5:1 (WCAG 2.1 AA) and
 * controlBorder, the boundary of a field, has 3:1 against its surroundings (WCAG
 * 1.4.11), as the same test measures; the others are fills and decorative borders. */

export const SurColors = {
  text: 'var(--sur-text, #0f1825)',
  // descriptions, secondary lines of a table, notes
  dimText: 'var(--sur-text-dim, #566579)',
  // text of an error
  dangerText: 'var(--sur-danger-text, #a62c16)',
  // box of an error
  dangerBg: 'var(--sur-danger-bg, #fdf3f3)',
  dangerBorder: 'var(--sur-danger-border, #f0c2c2)',
  // a block of text that is not the text of the page (the command to copy)
  codeBg: 'var(--sur-surface-2, #f8fafc)',
  codeBorder: 'var(--sur-border-strong, #d3dae6)',
  // field, select: the boundary has 3:1 against the surroundings
  controlBorder: 'var(--sur-control-border, #718096)',
  surface: 'var(--sur-surface, #ffffff)',
} as const;

// The fill of the status pill of an agent (white text on it, 4.5:1): the green
// and the gray of the shared theme (statusNewGreen, mediumGray) gave 2.1:1 and
// 4.0:1.
export const PILL_COLORS = {
  online: '#2e7d32',
  offline: '#c83814',
  unknown: '#666666',
} as const;
