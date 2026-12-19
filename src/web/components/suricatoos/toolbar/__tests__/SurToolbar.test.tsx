/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/// <reference types="node" />

import {type ReactNode} from 'react';
import {describe, expect, test, testing} from '@gsa/testing';
import {fireEvent, rendererWith, screen} from 'web/testing';
import fs from 'node:fs';
import path from 'node:path';
import Dialog from 'web/components/dialog/Dialog';
import {EditIcon, NewIcon, WizardIcon} from 'web/components/icon';
import IconMenu from 'web/components/menu/IconMenu';
import SurToolbarContext from 'web/components/suricatoos/toolbar/sur-toolbar-context';
import NewIconMenu from 'web/pages/tasks/icons/NewIconMenu';
import {cssRules} from 'web/testing/suricatoos-css';

// The toolbar of a list, as the EntitiesPage gives it to its icons.
const InToolbar = ({children}: {children: ReactNode}) => (
  <SurToolbarContext.Provider value={true}>
    {children}
  </SurToolbarContext.Provider>
);

describe('the New of the toolbar of a list', () => {
  test('in the toolbar of a list, the New with a click is a button with its title as text', () => {
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <NewIcon title="New Target" onClick={testing.fn()} />
      </InToolbar>,
    );
    const button = screen.getByRole('button', {name: 'New Target'});
    expect(button).toHaveAttribute('data-testid', 'new-icon');
    expect(button).toHaveAttribute('title', 'New Target');
    expect(button).toHaveAttribute('data-sur-destaque');
    expect(button).toHaveAttribute('data-variant', 'filled');
    expect(button).not.toHaveAttribute('aria-label');
    const svg = button.querySelector('svg');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
  });

  test('in the toolbar, the click calls onClick with the value', () => {
    const onClick = testing.fn();
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <NewIcon title="New Target" value="the value" onClick={onClick} />
      </InToolbar>,
    );
    fireEvent.click(screen.getByRole('button', {name: 'New Target'}));
    expect(onClick).toHaveBeenCalledWith('the value');
  });

  test('the highlight follows active', () => {
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <NewIcon active={false} title="New Target" onClick={testing.fn()} />
      </InToolbar>,
    );
    expect(screen.getByRole('button', {name: 'New Target'})).toBeDisabled();
  });

  test('the disabled of the caller wins, as in the icon', () => {
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <NewIcon disabled title="New Target" onClick={testing.fn()} />
      </InToolbar>,
    );
    expect(screen.getByRole('button', {name: 'New Target'})).toBeDisabled();
  });

  test('the disabled false of the caller wins over active, as in the icon', () => {
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <NewIcon
          active={false}
          disabled={false}
          title="New Target"
          onClick={testing.fn()}
        />
      </InToolbar>,
    );
    expect(screen.getByRole('button', {name: 'New Target'})).toBeEnabled();
  });

  test('no other icon of the toolbar gets text', () => {
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <NewIcon title="New Target" onClick={testing.fn()} />
        <EditIcon title="Edit" onClick={testing.fn()} />
      </InToolbar>,
    );
    const edit = screen.getByRole('button', {name: 'Edit Icon'});
    expect(edit).toHaveAttribute('title', 'Edit');
    expect(edit).not.toHaveAttribute('data-sur-destaque');
    expect(screen.queryByText('Edit')).toBeNull();
  });

  test('a dialog opened inside the toolbar does not inherit the highlight', () => {
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <Dialog title="A dialog">
          <NewIcon title="New Note" onClick={testing.fn()} />
        </Dialog>
      </InToolbar>,
    );
    expect(screen.queryByRole('button', {name: 'New Note'})).toBeNull();
    expect(screen.getByRole('button', {name: 'New Icon'})).toHaveAttribute(
      'title',
      'New Note',
    );
  });

  test('without the context, the New is as today', () => {
    const {render} = rendererWith({});
    render(<NewIcon title="New Target" onClick={testing.fn()} />);
    const button = screen.getByRole('button', {name: 'New Icon'});
    expect(button).toHaveAttribute('title', 'New Target');
    expect(button).not.toHaveAttribute('data-sur-destaque');
    expect(screen.queryByText('New Target')).toBeNull();
  });

  test('without a title, the New is not highlighted', () => {
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <NewIcon onClick={testing.fn()} />
      </InToolbar>,
    );
    expect(screen.getByRole('button', {name: 'New Icon'})).not.toHaveAttribute(
      'data-sur-destaque',
    );
  });

  test('the theme draws the icon of the highlight with the color of its text', () => {
    const theme = cssRules(
      fs.readFileSync(
        path.join(process.cwd(), 'public/suricatoos-theme.css'),
        'utf8',
      ),
    );
    const rule = theme.find(
      r => r.selector === '[data-sur-destaque] svg.lucide',
    );
    expect(rule?.declarations.map(d => `${d.prop}: ${d.value}`)).toEqual([
      'stroke: currentColor !important',
    ]);
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <NewIcon title="New Target" onClick={testing.fn()} />
      </InToolbar>,
    );
    const svg = screen
      .getByRole('button', {name: 'New Target'})
      .querySelector('svg') as SVGSVGElement;
    expect(svg.matches('[data-sur-destaque] svg.lucide')).toBe(true);
  });
});

describe('the New of the toolbar of the tasks', () => {
  test('in the toolbar of the tasks, the New opens the menu and has text', async () => {
    const {render} = rendererWith({capabilities: true});
    render(
      <InToolbar>
        <NewIconMenu onNewClick={testing.fn()} />
      </InToolbar>,
    );
    const button = screen.getByRole('button', {name: 'New Task'});
    expect(button).toHaveAttribute('title', 'New Task Menu');
    expect(button).toHaveAttribute('data-sur-destaque');
    expect(button).toHaveAttribute('data-variant', 'filled');
    // the icon inside is static (black stroke); the rule of the theme paints it
    const svg = button.querySelector('svg') as SVGSVGElement;
    expect(svg.matches('[data-sur-destaque] svg.lucide')).toBe(true);
    fireEvent.click(button);
    expect(await screen.findByTestId('new-task-menu')).toBeInTheDocument();
    expect(screen.getByTestId('new-import-task-menu')).toBeInTheDocument();
  });

  // the details of a task draw the same menu, outside the toolbar of a list
  test('outside the toolbar of a list, the menu of the New is as today', () => {
    const {render} = rendererWith({capabilities: true});
    render(<NewIconMenu onNewClick={testing.fn()} />);
    const button = screen.getByRole('button', {name: 'New Icon'});
    expect(button).toHaveAttribute('title', 'New Task Menu');
    expect(button).not.toHaveAttribute('data-sur-destaque');
    expect(screen.queryByText('New Task')).toBeNull();
  });

  test('in the toolbar, a menu without a label is as today', () => {
    const {render} = rendererWith({});
    render(
      <InToolbar>
        <IconMenu icon={<WizardIcon />} title="Task Wizards Menu">
          <div>Child</div>
        </IconMenu>
      </InToolbar>,
    );
    expect(screen.getByTitle('Task Wizards Menu')).not.toHaveAttribute(
      'data-sur-destaque',
    );
  });
});
