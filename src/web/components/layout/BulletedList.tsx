/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import styled from 'styled-components';

interface BulletedListProps {
  items: readonly string[];
}

const List = styled.ul`
  list-style-type: disc;
  margin: 0;
  padding-inline-start: 1em;
`;

const BulletedList = ({items}: BulletedListProps) => {
  if (items.length === 0) {
    return null;
  }

  return (
    <List>
      {items.map((item, index) => (
        <li key={`${index}:${item}`}>{item}</li>
      ))}
    </List>
  );
};

export default BulletedList;
