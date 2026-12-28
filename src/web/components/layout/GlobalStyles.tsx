/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {createGlobalStyle} from 'styled-components';
import Theme, {darkColorVariables} from 'web/utils/theme';

const GlobalStyles = createGlobalStyle`
  @media screen {
    :root[data-mantine-color-scheme='dark'] {
      ${darkColorVariables}
    }
  }

  @media print {
    :root[data-mantine-color-scheme='dark'] body {
      background-color: ${Theme.white};
      color: ${Theme.black} !important;
    }
  }

  html {
    box-sizing: border-box;
  }

  *, *:before, *:after {
    box-sizing: inherit;
  }

  body {
    margin: 0;
    font-family: ${Theme.Font.default};
    font-size: ${Theme.Font.defaultSize};
    color: ${Theme.text};
  }

  a:link {
    color: ${Theme.link};
    text-decoration: none;
  }

  a:visited {
    color: revert;
  }

  :root[data-mantine-color-scheme='dark'] a:visited:not(:hover, :focus) {
    color: ${Theme.link};
  }

  a:hover, a:focus {
    color: ${Theme.linkHover};
    text-decoration: underline;
  }

  pre {
    white-space: pre-wrap;
    word-wrap: break-word;
  }

  img {
    border: 0;
  }

  svg {
    overflow: hidden;
  }

  h1 {
    font-size: 20px;
  }

  h2 {
    font-size: 18px;
  }

  h3 {
    font-size: 16px;
  }

  h4 {
    font-size: 14px;
    margin-bottom: 0;
  }

  p {
    margin: 0 0 10px;
  }

  .axis-label {
    fill: ${Theme.textSubtle};
  }

  .axis-line, .axis-tick line {
    shape-rendering: 'crispEdges';
    stroke: ${Theme.chartAxis};
    stroke-width: 0.99;
  }

  .mantine-Notifications-root.width-before-scroll-bar[data-position='top-right'] {
  top: calc(var(--header-height) + var(--mantine-spacing-md));
}
`;

export default GlobalStyles;
