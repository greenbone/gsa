/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test} from '@gsa/testing';
import {fireEvent, rendererWith, screen} from 'web/testing';
import {createMemoryRouter, RouterProvider} from 'react-router';
import GSA_VERSION from 'version';
import AboutPage from 'web/pages/about/AboutPage';
import {LocationDisplay} from 'web/testing/Components';

const SETTINGS = {vendorTitle: 'Suricatoos', vendorVersion: 'Suricatoos 1.0'};

const NOTICES = [
  'Based on the Greenbone Security Assistant (GSA), © Greenbone AG and contributors.',
  'Modifications © 2026 Suricatoos.',
  'This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.',
  'This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License for more details.',
  'Translations of this notice are for information only; the English text of the license prevails.',
];

// A gmp that writes down every property read on it: the page may read its
// settings (the config.js that any visitor of the login gets) and nothing else,
// so no command of the gvmd.
const renderAbout = (
  entries: string[],
  settings: Record<string, unknown> = SETTINGS,
) => {
  const read: string[] = [];
  const gmp = new Proxy({settings} as Record<string, unknown>, {
    get(target, prop) {
      read.push(String(prop));
      return target[prop as string];
    },
  });
  const router = createMemoryRouter(
    [
      {path: '/about', element: <AboutPage />},
      {path: '*', element: <LocationDisplay />},
    ],
    {initialEntries: entries, initialIndex: entries.length - 1},
  );
  const {render} = rendererWith({gmp, router: false});
  render(<RouterProvider router={router} />);
  return {read};
};

describe('AboutPage', () => {
  test('shows the name, the version, the copyright, the warranty, the license and the two links', () => {
    renderAbout(['/about']);
    expect(document.querySelector('[data-sur-about]')).not.toBeNull();
    expect(screen.getByRole('heading', {name: 'About'})).toBeInTheDocument();
    expect(screen.getByText('Suricatoos')).toBeInTheDocument();
    expect(screen.getByText('Suricatoos 1.0')).toBeInTheDocument();
    for (const notice of NOTICES) {
      expect(screen.getByText(notice)).toBeInTheDocument();
    }
    expect(
      screen.getByRole('link', {name: 'License text (GNU AGPL v3)'}),
    ).toHaveAttribute('href', '/codigo-fonte/LICENSE.txt');
    expect(
      screen.getByRole('link', {name: 'Source code of the version in use'}),
    ).toHaveAttribute('href', '/codigo-fonte/');
  });

  test('without vendorVersion, shows the version of the GSA', () => {
    renderAbout(['/about'], {vendorTitle: 'Suricatoos'});
    expect(screen.getByText(`Version ${GSA_VERSION}`)).toBeInTheDocument();
  });

  test('reads the settings of the gmp and nothing else (no call to the gvmd)', () => {
    const {read} = renderAbout(['/about']);
    expect(read.length).toBeGreaterThan(0);
    expect([...new Set(read)]).toEqual(['settings']);
  });

  test('Back without a previous page goes to the login', () => {
    renderAbout(['/about']);
    fireEvent.click(screen.getByRole('button', {name: 'Back'}));
    expect(screen.getByTestId('location-pathname')).toHaveTextContent('/login');
  });

  test('Back with a previous page goes back to it', () => {
    renderAbout(['/tasks', '/about']);
    fireEvent.click(screen.getByRole('button', {name: 'Back'}));
    expect(screen.getByTestId('location-pathname')).toHaveTextContent('/tasks');
  });
});
