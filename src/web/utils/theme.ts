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
  progressTrack: string; // used by: progress bar empty part
  progressTextTrack: string; // used by: progress bar empty part text
  progressTextWarn: string; // used by: progress bar warn text
  progressTextError: string; // used by: progress bar error text
  progressTextLow: string; // used by: progress bar low text
  progressTextNew: string; // used by: progress bar new text
  progressTextRun: string; // used by: progress bar run text
  progressTextLog: string; // used by: progress bar log text
  severityTextCritical: string; // used by: severity critical text
  severityTextHigh: string; // used by: severity high text
  severityTextMedium: string; // used by: severity medium text
  severityTextLow: string; // used by: severity low text
  severityTextLog: string; // used by: severity log text
  diffAdded: string;
  diffRemoved: string;
  diffInfo: string;
  chartLabel: string; // used by: chart labels
  Layers: ThemeLayer;
  Font: ThemeFont;
}

const Theme: ThemeInterface = {
  /* source styleguide */
  lightGreen: 'var(--gsa-lightGreen, #A1DDBA)',
  green: 'var(--gsa-green, #11ab51)',

  lightGray: 'var(--gsa-lightGray, #e5e5e5)', // used by: disabled inputs
  mediumDarkGray: 'var(--gsa-mediumDarkGray, #c2c2c2)',
  mediumGray: 'var(--gsa-mediumGray, #7F7F7F)',
  darkGray: 'var(--gsa-darkGray, #4C4C4C)',

  /* source own */
  white: 'var(--gsa-white, #fff)',
  dialogGray: 'var(--gsa-dialogGray, #f3f3f3)', // used by: dialog and dashboard display backgrounds
  inputBorderGray: 'var(--gsa-inputBorderGray, #bfbfbf)', // used by: form field, (Multi-)Select, ProgressBar
  black: 'var(--gsa-black, #000)',
  loginButtonGray: 'var(--gsa-loginButtonGray, #4c4c4d)', // used by: login button
  loginButtonHover: 'var(--gsa-loginButtonHover, #212121)', // used by: login button at hover

  lightRed: 'var(--gsa-lightRed, #fdf2f2)', // used by: dialog errors background
  mediumLightRed: 'var(--gsa-mediumLightRed, #f4b1b2)', // used by: dialog errors border
  warningRed: 'var(--gsa-warningRed, #e5393d)', // used for warning font color at login dialog
  darkRed: 'var(--gsa-darkRed, #c12c30)', // used by: dialog errors font
  errorRed: 'var(--gsa-errorRed, #c83814)', // used by: progressbar

  complianceYes: 'var(--gsa-complianceYes, #4cb045)',
  complianceNo: 'var(--gsa-complianceNo, #D80000)',
  complianceIncomplete: 'var(--gsa-complianceIncomplete, orange)',
  complianceUndefined: 'var(--gsa-complianceUndefined, silver)',

  lightBlue: 'var(--gsa-lightBlue, #d6e6fd)', // used by InfoPanel and dashboard hovering
  mediumBlue: 'var(--gsa-mediumBlue, #77acf7)', // used by active/hovered items in Select
  blue: 'var(--gsa-blue, #0a53b8)', // used by: links
  severityLowBlue: 'var(--gsa-severityLowBlue, #4f91c7)', // used by: progressbar

  severityWarnYellow: 'var(--gsa-severityWarnYellow, #f0a519)', // used by: progressbar

  severityClassLog: 'var(--gsa-severityClassLog, #DDDDDD)',
  severityClassLow: 'var(--gsa-severityClassLow, #A0C5F9)',
  severityClassMedium: 'var(--gsa-severityClassMedium, #F3B865)',
  severityClassHigh: 'var(--gsa-severityClassHigh, #F0868A)',
  severityClassCritical: 'var(--gsa-severityClassCritical, #C12C30)',

  statusNewGreen: 'var(--gsa-statusNewGreen, #99be48)', // used by: progressbar
  statusRunGreen: 'var(--gsa-statusRunGreen, #70c000)', // used by: progressbar
  statusLogGray: 'var(--gsa-statusLogGray, #808080)', // used by: progressbar

  paleGreen: 'var(--gsa-paleGreen, #99BE48)', // used by: compliance status bar

  /* source ? */
  darkGreen: 'var(--gsa-darkGreen, #074320)', // RGB: 7, 67, 32
  darkGreenTransparent: 'var(--gsa-darkGreenTransparent, rgba(7, 67, 32, 0.8))', // corresponds to darkGreen

  progressTrack: 'var(--gsa-progressTrack, #4C4C4C)', // used by: progress bar empty part
  progressTextTrack: 'var(--gsa-progressTextTrack, #fff)', // used by: progress bar empty part text
  progressTextWarn: 'var(--gsa-progressTextWarn, #fff)', // used by: progress bar warn text
  progressTextError: 'var(--gsa-progressTextError, #fff)', // used by: progress bar error text
  progressTextLow: 'var(--gsa-progressTextLow, #fff)', // used by: progress bar low text
  progressTextNew: 'var(--gsa-progressTextNew, #fff)', // used by: progress bar new text
  progressTextRun: 'var(--gsa-progressTextRun, #fff)', // used by: progress bar run text
  progressTextLog: 'var(--gsa-progressTextLog, #fff)', // used by: progress bar log text
  severityTextCritical: 'var(--gsa-severityTextCritical, #fff)', // used by: severity critical text
  severityTextHigh: 'var(--gsa-severityTextHigh, #fff)', // used by: severity high text
  severityTextMedium: 'var(--gsa-severityTextMedium, #000)', // used by: severity medium text
  severityTextLow: 'var(--gsa-severityTextLow, #fff)', // used by: severity low text
  severityTextLog: 'var(--gsa-severityTextLog, #fff)', // used by: severity log text
  chartLabel: 'var(--gsa-chartLabel, #f3f3f3)', // used by: chart labels

  diffAdded: 'var(--gsa-diffAdded, #e6ffedff)',
  diffRemoved: 'var(--gsa-diffRemoved, #ffeef0)',
  diffInfo: 'var(--gsa-diffInfo, rgba(0, 0, 0, 0.3))',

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

export default Theme;
