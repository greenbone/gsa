/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import styled from 'styled-components';
import Table from 'web/components/table/Table';
import Theme from 'web/utils/theme';

const StripedTable = styled(Table)`
  & th,
  & td {
    padding: 4px 10px;
    border-bottom: 1px solid ${Theme.border};
  }
  & tfoot tr {
    background: ${Theme.surface};
  }
  & tfoot tr td {
    border-bottom: 1px solid ${Theme.border};
    padding: 15px 0;
  }
  @media screen {
    & > tbody:nth-of-type(even),
    & > tbody:only-of-type > tr:nth-of-type(even) {
      background: ${Theme.surfaceSubtle};
    }
    & > tbody:not(:only-of-type):hover,
    & > tbody:only-of-type > tr:hover {
      background: ${Theme.surfaceHover};
    }
    :root[data-mantine-color-scheme='dark'] & > tbody:not(:only-of-type):hover,
    :root[data-mantine-color-scheme='dark'] & > tbody:only-of-type > tr:hover {
      --gsa-link: var(--link-color-hover);
    }
  }
`;

StripedTable.displayName = 'StripedTable';

export default StripedTable;
