/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import styled from 'styled-components';
import Layout from 'web/components/layout/Layout';
import Theme from 'web/utils/theme';

// Suricatoos: the colors of the error box follow the color scheme (the box was
// light red in both, and its text took the color of the page, which is light in
// the dark scheme: unreadable).
const ErrorContainer = styled(Layout)`
  padding: 15px;
  margin: 15px 15px 15px 15px;
  border: 1px solid var(--sur-danger-border, ${Theme.mediumLightRed});
  background-color: var(--sur-danger-bg, ${Theme.lightRed});
  color: var(--sur-danger-text, inherit);
`;

export default ErrorContainer;
