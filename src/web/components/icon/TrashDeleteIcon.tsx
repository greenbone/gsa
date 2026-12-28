/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import styled from 'styled-components';
import DeleteIcon from 'web/components/icon/DeleteIcon';
import Theme from 'web/utils/theme';

const TrashDeleteIcon = styled(DeleteIcon)`
  & svg:hover {
    background-color: ${Theme.errorSurface};
  }
  & svg:hover path {
    fill: ${Theme.errorText};
  }
`;

export default TrashDeleteIcon;
