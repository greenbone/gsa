/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {createRoot} from 'react-dom/client';
import {StyleSheetManager} from 'styled-components';
import {onLocaleReady} from 'gmp/locale/lang';
import App from 'web/App';
// Suricatoos: the fonts of the theme (public/suricatoos-theme.css) come from
// this bundle (@fontsource, OFL-1.1; the notices are in
// public/licenses/fonts-OFL-1.1.txt): nothing is requested from a third-party
// CDN. Only the weights the theme uses.
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';

const root = createRoot(document.getElementById('app') as HTMLElement);
// Suricatoos: the first paint waits for the catalog of the detected language
// (at most 2 s), instead of showing the English keys and then switching.
onLocaleReady(() =>
  root.render(
    <StyleSheetManager enableVendorPrefixes>
      <App />
    </StyleSheetManager>,
  ),
);
