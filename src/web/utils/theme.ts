/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

interface ThemeLayer {
  menu: number;
  aboveAll: number;
  onTop: number;
  belowAll: number;
  higher: number;
  default: number;
}

interface ThemeFont {
  default: string;
  dialog: string;
  defaultSize: string;
}

interface ThemeInterface {
  lightGreen: string;
  green: string;
  lightGray: string;
  mediumDarkGray: string;
  mediumGray: string;
  darkGray: string;
  white: string;
  dialogGray: string;
  inputBorderGray: string;
  black: string;
  loginButtonGray: string;
  loginButtonHover: string;
  lightRed: string;
  mediumLightRed: string;
  warningRed: string;
  darkRed: string;
  errorRed: string;
  complianceYes: string;
  complianceNo: string;
  complianceIncomplete: string;
  complianceUndefined: string;
  lightBlue: string;
  mediumBlue: string;
  blue: string;
  severityLowBlue: string;
  severityWarnYellow: string;
  severityClassLog: string;
  severityClassLow: string;
  severityClassMedium: string;
  severityClassHigh: string;
  severityClassCritical: string;
  statusNewGreen: string;
  statusRunGreen: string;
  statusLogGray: string;
  paleGreen: string;
  darkGreen: string;
  darkGreenTransparent: string;
  Layers: ThemeLayer;
  Font: ThemeFont;
}

const palette: ThemeInterface = {
  /* source styleguide */
  lightGreen: '#a9b8ff',
  green: '#5b7cfa',

  lightGray: '#e5e5e5', // used by: disabled inputs
  mediumDarkGray: '#c2c2c2',
  mediumGray: '#7F7F7F',
  darkGray: '#4C4C4C',

  /* source own */
  white: '#fff',
  dialogGray: '#f3f3f3', // used by: dialog and dashboard display backgrounds
  inputBorderGray: '#bfbfbf', // used by: form field, (Multi-)Select, ProgressBar
  black: '#000',
  loginButtonGray: '#4c4c4d', // used by: login button
  loginButtonHover: '#212121', // used by: login button at hover

  lightRed: '#fdf2f2', // used by: dialog errors background
  mediumLightRed: '#f4b1b2', // used by: dialog errors border
  warningRed: '#e5393d', // used for warning font color at login dialog
  darkRed: '#c12c30', // used by: dialog errors font
  errorRed: '#c83814', // used by: progressbar

  complianceYes: '#4cb045',
  complianceNo: '#D80000',
  complianceIncomplete: 'orange',
  complianceUndefined: 'silver',

  lightBlue: '#d6e6fd', // used by InfoPanel and dashboard hovering
  mediumBlue: '#77acf7', // used by active/hovered items in Select
  blue: '#0a53b8', // used by: links
  severityLowBlue: '#4f91c7', // used by: progressbar

  severityWarnYellow: '#f0a519', // used by: progressbar

  severityClassLog: '#D4DAE1',
  severityClassLow: '#83A9DE',
  severityClassMedium: '#EAA83D',
  severityClassHigh: '#EE8654',
  severityClassCritical: '#D5383C',

  statusNewGreen: '#99be48', // used by: progressbar
  statusRunGreen: '#70c000', // used by: progressbar
  statusLogGray: '#808080', // used by: progressbar

  paleGreen: '#99BE48', // used by: compliance status bar

  /* source ? */
  darkGreen: '#2a3a7a', // RGB: 7, 67, 32
  darkGreenTransparent: 'rgba(7, 67, 32, 0.8)', // corresponds to darkGreen

  Layers: {
    menu: 600,
    aboveAll: 500,
    onTop: 100,
    belowAll: -100,
    higher: 1,
    default: 0,
  },

  Font: {
    default: 'Verdana, sans-serif',
    dialog: 'Trebuchet MS, Tahoma, Verdana, Arial, sans-serif',
    defaultSize: 'var(--mantine-font-size-md)',
  },
};

// Pair the existing GSA colors with OpenSight shades for dark surfaces.
const colorRoles = {
  surface: ['surface', palette.white, 'var(--mantine-color-dark-7)'],
  surfaceSubtle: [
    'surface-subtle',
    palette.dialogGray,
    'var(--mantine-color-dark-6)',
  ],
  surfaceHover: [
    'surface-hover',
    palette.lightGray,
    'var(--mantine-color-dark-5)',
  ],
  text: ['text', palette.black, 'var(--mantine-color-gray-1)'],
  textSubtle: ['text-subtle', palette.darkGray, 'var(--mantine-color-gray-3)'],
  textMuted: ['text-muted', '#666666', 'var(--mantine-color-gray-4)'],
  border: ['border', palette.lightGray, 'var(--mantine-color-dark-4)'],
  borderStrong: [
    'border-strong',
    palette.mediumDarkGray,
    'var(--mantine-color-gray-6)',
  ],
  inputBorder: [
    'input-border',
    palette.inputBorderGray,
    'var(--mantine-color-gray-6)',
  ],
  link: ['link', palette.blue, 'var(--link-color)'],
  linkHover: ['link-hover', 'blue', 'var(--link-color-hover)'],
  infoText: ['info-text', palette.blue, 'var(--mantine-color-blue-3)'],
  accent: ['accent', palette.darkGreen, 'var(--mantine-color-green-4)'],
  successSurface: [
    'success-surface',
    palette.lightGreen,
    'var(--mantine-color-green-9)',
  ],
  errorText: ['error-text', palette.darkRed, 'var(--mantine-color-red-3)'],
  errorSurface: [
    'error-surface',
    palette.lightRed,
    'var(--mantine-color-red-9)',
  ],
  errorHoverSurface: [
    'error-hover-surface',
    palette.mediumLightRed,
    'var(--mantine-color-red-8)',
  ],
  errorBorder: [
    'error-border',
    palette.mediumLightRed,
    'var(--mantine-color-red-5)',
  ],
  infoSurface: [
    'info-surface',
    palette.lightBlue,
    'var(--mantine-color-blue-9)',
  ],
  infoDivider: [
    'info-divider',
    palette.lightBlue,
    'var(--mantine-color-blue-5)',
  ],
  infoBorder: [
    'info-border',
    palette.mediumBlue,
    'var(--mantine-color-blue-5)',
  ],
  loginGradientStart: [
    'login-gradient-start',
    palette.lightGreen,
    'var(--mantine-color-green-8)',
  ],
  loginGradientEnd: [
    'login-gradient-end',
    palette.green,
    'var(--mantine-color-green-9)',
  ],
  loginFooter: ['login-footer', palette.black, 'var(--mantine-color-gray-1)'],
  chartAxis: ['chart-axis', palette.mediumGray, 'var(--mantine-color-gray-5)'],
  chartTrend: [
    'chart-trend',
    palette.darkGreenTransparent,
    'var(--mantine-color-green-4)',
  ],
  chartError: ['chart-error', '#800000', 'var(--mantine-color-red-4)'],
  chartCritical: [
    'chart-critical',
    palette.severityClassCritical,
    'var(--mantine-color-red-5)',
  ],
} as const;

export const darkColorVariables = Object.values(colorRoles)
  .map(([name, , dark]) => `--gsa-${name}: ${dark};`)
  .join('\n');

export const lightColorVariables = new Map(
  Object.values(colorRoles).map(([name, light]) => [`--gsa-${name}`, light]),
);

const roleColors = Object.fromEntries(
  Object.entries(colorRoles).map(([role, [name, light]]) => [
    role,
    `var(--gsa-${name}, ${light})`,
  ]),
) as Record<keyof typeof colorRoles, string>;

export default {...palette, ...roleColors};
