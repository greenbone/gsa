/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/// <reference types="node" />

import {afterEach, describe, expect, test, testing} from '@gsa/testing';
import {rendererWith, screen, waitFor} from 'web/testing';
import i18next from 'i18next';
import fs from 'node:fs';
import path from 'node:path';
import date from 'gmp/models/date';
import {createSession} from 'gmp/testing';
import SurHeader from 'web/components/suricatoos/shell/SurHeader';

const createGmp = (settings: Record<string, unknown> = {}) => ({
  settings,
  session: createSession({
    username: 'testUser',
    timezone: 'UTC',
    sessionTimeout: date(Date.now() + 3600 * 1000),
  }),
  user: {renewSession: testing.fn()},
  doLogout: testing.fn().mockResolvedValue(undefined),
});

const renderHeader = (settings: Record<string, unknown> = {}) => {
  const {render} = rendererWith({gmp: createGmp(settings), router: true});
  return render(<SurHeader userItems={[]} />);
};

afterEach(async () => {
  await i18next.changeLanguage('en');
});

describe('SurHeader', () => {
  test('the logo names the link to the start page with the name of the product', async () => {
    renderHeader({vendorTitle: 'Suricatoos'});
    const link = screen.getByRole('link', {name: 'Suricatoos'});
    expect(link).toHaveAttribute('href', '/dashboards');
    await waitFor(() =>
      expect(screen.getByTestId('GreenboneWhiteLogo')).toBeVisible(),
    );
    expect(link).toContainElement(screen.getByTestId('GreenboneWhiteLogo'));
  });

  test('without a title, or with a label the appliance table does not know, the name is the one of the page title', () => {
    renderHeader({vendorLabel: 'not-in-the-table.svg'});
    expect(screen.getByRole('link', {name: 'OPENVAS'})).toHaveAttribute(
      'href',
      '/dashboards',
    );
  });

  test('the controls have names of their own', () => {
    renderHeader({vendorTitle: 'Suricatoos'});
    const commandCenter = screen.getByRole('link', {
      name: 'Central de Comandos',
    });
    expect(commandCenter).toHaveAttribute(
      'href',
      'https://reports.suricatoos.com/frota',
    );
    expect(commandCenter).toHaveAttribute('target', '_blank');
    expect(commandCenter).toHaveAttribute('rel', 'noopener noreferrer');
    expect(
      screen.getByRole('button', {name: 'Select language'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Switch color theme'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Renew session timeout'}),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'testUser'})).toHaveAttribute(
      'aria-haspopup',
      'menu',
    );
    expect(screen.queryByRole('button', {name: /manual/i})).toBeNull();
  });

  test('the names are translated (pt-BR)', async () => {
    const catalog = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), 'public/locales/gsa-pt_BR.json'),
        'utf8',
      ),
    );
    i18next.addResourceBundle('pt_BR', 'gsa', catalog, true, true);
    try {
      await i18next.changeLanguage('pt_BR');
      renderHeader({vendorTitle: 'Suricatoos'});
      for (const name of [
        'Selecionar idioma',
        'Trocar o esquema de cores',
        'Renovar tempo limite da sessão',
      ]) {
        expect(screen.getByRole('button', {name})).toBeInTheDocument();
      }
    } finally {
      i18next.removeResourceBundle('pt_BR', 'gsa');
    }
  });

  test('the order of tabulation is the logo, the Command Center, the language, the scheme, the clock and the menu of the user', async () => {
    const {userEvent} = renderHeader({vendorTitle: 'Suricatoos'});
    const order = [
      screen.getByRole('link', {name: 'Suricatoos'}),
      screen.getByRole('link', {name: 'Central de Comandos'}),
      screen.getByRole('button', {name: 'Select language'}),
      screen.getByRole('button', {name: 'Switch color theme'}),
      screen.getByRole('button', {name: 'Renew session timeout'}),
      screen.getByRole('button', {name: 'testUser'}),
    ];
    order[0].focus();
    for (const next of order.slice(1)) {
      await userEvent.tab();
      expect(next).toHaveFocus();
    }
  });

  test('draws no header of its own (the AppShell has the one landmark)', () => {
    const {container} = renderHeader({vendorTitle: 'Suricatoos'});
    expect(container.querySelector('header')).toBeNull();
  });
});
