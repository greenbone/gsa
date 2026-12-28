/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type ReactNode} from 'react';
import styled from 'styled-components';

type BulletedListProps = {
  'aria-label'?: string;
  className?: string;
} & (
  | {items: readonly string[]; children?: never}
  | {items?: never; children: ReactNode}
);

const List = styled.ul`
  list-style-type: disc;
  margin: 0;
  padding-inline-start: 1em;
`;

const BulletedList = ({
  'aria-label': ariaLabel,
  children,
  className,
  items,
}: BulletedListProps) => {
  if (items?.length === 0) {
    return null;
  }

  return (
    <List aria-label={ariaLabel} className={className}>
      {items?.map((item, index) => <li key={`${index}:${item}`}>{item}</li>) ??
        children}
    </List>
  );
};

export default BulletedList;
