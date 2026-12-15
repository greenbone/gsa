/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import styled from 'styled-components';
import Theme from 'web/utils/theme';

const TableHeader = styled.thead`
  & a {
    text-decoration: none;
    color: ${Theme.text};
  }

  & a:hover {
    text-decoration: underline;
    color: ${Theme.text};
  }

  @media print {
    border-bottom: 1px solid black;

    & a,
    & a:hover {
      text-decoration: none;
      color: ${Theme.text};
    }
  }
`;

export default TableHeader;
