/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React, {useContext, useRef} from 'react';
import {Menu, Button} from '@mantine/core';
import {isDefined} from 'gmp/utils/identity';
import SurToolbarContext from 'web/components/suricatoos/toolbar/sur-toolbar-context';

interface IconMenuProps {
  children: React.ReactNode | React.ReactNode[];
  icon?: React.ReactNode;
  // Suricatoos: the visible text of the menu in the toolbar of a list (§6.2)
  label?: string;
  title?: string;
}

interface IconMenuItemProps {
  children: React.ReactNode;
  onChoose: () => void;
}

// Suricatoos: the Enter and the Space on an item click the item itself, and not
// its entry, where the action is: the item passes on to the entry the click
// that did not come from it, and the click passed on reaches the action once,
// as the click on the entry does (§6.2)
const IconMenuItem = ({children, onChoose}: IconMenuItemProps) => {
  const entryRef = useRef<HTMLDivElement>(null);
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onChoose();
    const entry = entryRef.current;
    if (entry && !entry.contains(event.target as Node)) {
      (entry.firstElementChild as HTMLElement | null)?.click();
    }
  };
  return (
    <Menu.Item onClick={handleClick}>
      <div ref={entryRef} style={{display: 'contents'}}>
        {children}
      </div>
    </Menu.Item>
  );
};

const IconMenu = ({children, icon, label, title}: IconMenuProps) => {
  const inToolbarOfList = useContext(SurToolbarContext);
  const targetRef = useRef<HTMLButtonElement>(null);
  const focusTarget = () => targetRef.current?.focus({preventScroll: true});
  const menuEntries = React.Children.map(children, child => {
    if (!child) return undefined;
    return <IconMenuItem onChoose={focusTarget}>{child}</IconMenuItem>;
  })?.filter(Boolean);

  return (
    // Suricatoos: choosing an item puts the focus on the button of the menu,
    // and a dialog that the action opens takes it when it appears; the menu
    // does not give the focus back on its own: the Esc still does, by the way
    // of Mantine, and a click outside leaves the focus where the click put it
    // (§6.2)
    <Menu returnFocus={false}>
      <Menu.Target>
        {inToolbarOfList && isDefined(label) ? (
          // Suricatoos: in the toolbar of a list, the menu with a label (the New
          // of the tasks) opens from a button with its label as text (§6.2)
          <Button
            ref={targetRef}
            data-sur-destaque=""
            leftSection={<span aria-hidden="true">{icon}</span>}
            size="xs"
            title={title}
            variant="filled"
          >
            {label}
          </Button>
        ) : (
          <Button
            ref={targetRef}
            style={{padding: 0, minWidth: 'auto'}}
            title={title}
            variant="transparent"
          >
            {isDefined(icon) ? icon : 'Menu'}
          </Button>
        )}
      </Menu.Target>
      <Menu.Dropdown>{menuEntries}</Menu.Dropdown>
    </Menu>
  );
};

export default IconMenu;
