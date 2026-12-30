/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type ReactNode} from 'react';
import styled, {css} from 'styled-components';

type ListSpacing = 'compact' | 'default' | {indent: string};

type BulletedListProps = {
  'aria-label'?: string;
  className?: string;
  spacing?: ListSpacing;
  wrap?: boolean;
} & (
  | {items: readonly string[]; children?: never}
  | {items?: never; children: ReactNode}
);

const List = styled.ul<{$spacing: ListSpacing; $wrap: boolean}>`
  list-style-type: disc;
  overflow-wrap: ${({$wrap}) => ($wrap ? 'anywhere' : undefined)};
  ${({$spacing}) =>
    $spacing !== 'default' &&
    css`
      margin: 0;
      padding-inline-start: ${$spacing === 'compact' ? '1em' : $spacing.indent};
    `}
`;

const BulletedList = ({
  'aria-label': ariaLabel,
  children,
  className,
  items,
  spacing = 'compact',
  wrap = false,
}: BulletedListProps) => {
  if (items?.length === 0) {
    return undefined;
  }

  return (
    <List
      $spacing={spacing}
      $wrap={wrap}
      aria-label={ariaLabel}
      className={className}
    >
      {items?.map((item, index) => <li key={`${index}:${item}`}>{item}</li>) ??
        children}
    </List>
  );
};

export default BulletedList;
