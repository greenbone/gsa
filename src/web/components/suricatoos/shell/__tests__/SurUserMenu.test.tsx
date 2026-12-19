/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test, testing} from '@gsa/testing';
import {fireEvent, rendererWith, screen, wait} from 'web/testing';
import {_l} from 'gmp/locale/lang';
import {createSession} from 'gmp/testing';
import SurUserMenu from 'web/components/suricatoos/shell/SurUserMenu';

// jsdom has no layout, so Mantine keeps the dropdown display:none: the items are
// queried with {hidden: true}, as in LanguageSwitch.test.tsx.
const hidden = {hidden: true};

const TRASH = [{to: '/trashcan', label: _l('Trashcan')}];

const openMenu = () => {
  const gmp = {
    session: createSession({username: 'ana', timezone: 'America/Sao_Paulo'}),
    doLogout: testing.fn().mockResolvedValue(undefined),
  };
  const {render} = rendererWith({
    gmp,
    router: true,
    route: '/tasks?filter=x',
    showLocation: true,
  });
  return {gmp, ...render(<SurUserMenu items={TRASH} />)};
};

describe('SurUserMenu', () => {
  test('opens by the keyboard, with Settings, the time zone, Trashcan and Logout, in this order', async () => {
    const {userEvent} = openMenu();
    const trigger = screen.getByRole('button', {name: 'ana'});
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const items = await screen.findAllByRole('menuitem', hidden);
    expect(items.map(item => item.textContent)).toEqual([
      'Settings',
      'Trashcan',
      'Logout',
    ]);
    expect(items[0]).toHaveAttribute('href', '/usersettings');
    expect(items[1]).toHaveAttribute('href', '/trashcan');
    const zone = screen.getByText('America/Sao_Paulo');
    // between Settings and Trashcan, as a line and not as an item
    expect(
      items[0].compareDocumentPosition(zone) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      zone.compareDocumentPosition(items[1]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Timezone')).toBeInTheDocument();
  });

  test('Logout saves the last page, calls doLogout and goes to /login?type=logout', async () => {
    const {gmp} = openMenu();
    fireEvent.click(screen.getByRole('button', {name: 'ana'}));
    fireEvent.click(
      await screen.findByRole('menuitem', {name: 'Logout', ...hidden}),
    );
    await wait();
    expect(gmp.doLogout).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem('gsa_last_visited_page_ana')).toEqual(
      '/tasks?filter=x',
    );
    expect(screen.getByTestId('location-pathname')).toHaveTextContent('/login');
    expect(screen.getByTestId('location-search')).toHaveTextContent(
      '?type=logout',
    );
  });
});
