/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {fireEvent, rendererWith, screen, waitFor} from 'web/testing';
import CollectionCounts from 'gmp/collection/collection-counts';
import date from 'gmp/models/date';
import {createSession} from 'gmp/testing';
import Header from 'web/components/structure/Header';
import ReportExportManager from 'web/report-export/ReportExportManager';

const createGmp = () => ({
  settings: {
    vendorLabel: 'gsm-150_label.svg',
  },
  session: createSession({
    username: 'testUser',
    timezone: 'UTC',
    sessionTimeout: date(Date.now() + 3600 * 1000),
  }),
  doLogout: testing.fn().mockResolvedValue(undefined),
  reportexport: {
    getReportExports: testing.fn().mockResolvedValue({
      data: [],
      meta: {counts: new CollectionCounts({first: 1})},
    }),
  },
});

const renderHeader = (render: (element: React.ReactElement) => unknown) =>
  render(
    <ReportExportManager>
      <Header />
    </ReportExportManager>,
  );

describe('Header tests', () => {
  test('renders component', async () => {
    const {render} = rendererWith({
      gmp: createGmp(),
      router: true,
    });

    renderHeader(render);

    expect(screen.getByText('UTC')).toBeVisible();

    // Suricatoos: the language switch is a menu button with a name of its own
    const langBtn = screen.getByRole('button', {
      name: 'Select language',
    });
    expect(langBtn).toBeVisible();

    const renewBtn = screen.getByRole('button', {
      name: 'Refresh CCW Icon',
    });
    expect(renewBtn).toBeVisible();

    const username = screen.getByText('testUser');
    expect(username).toBeVisible();

    const themeSwitch = screen.getByRole('button', {
      name: 'Switch color theme',
    });

    expect(themeSwitch).toBeVisible();

    fireEvent.click(themeSwitch);
    expect(document.documentElement).toHaveAttribute(
      'data-mantine-color-scheme',
      'dark',
    );
    fireEvent.click(themeSwitch);
    expect(document.documentElement).toHaveAttribute(
      'data-mantine-color-scheme',
      'light',
    );

    await waitFor(() => {
      const logo = screen.getByTestId('Enterprise150');
      expect(logo).toBeVisible();

      const logoLink = screen.getByTestId('header-logo-link');
      expect(logoLink).toHaveAttribute('href', '/dashboards');
      expect(logoLink.querySelector('svg')).toHaveAttribute('width', '170px');
      expect(logoLink.querySelector('svg')).toHaveAttribute('height', '40px');
    });

    const manualLink = screen.getByTestId('manual-link');
    expect(manualLink).toBeVisible();
  });

  test('opens user menu, checks items and logs out user', async () => {
    const gmp = createGmp();
    const {render} = rendererWith({
      gmp,
      router: true,
    });

    renderHeader(render);

    const settingsBtn = screen.getByText('testUser');
    fireEvent.mouseOver(settingsBtn);
    await waitFor(() => screen.getByText('Settings'));

    const logoutBtn = screen.getByText('Logout');
    fireEvent.click(logoutBtn);
    expect(gmp.doLogout).toHaveBeenCalled();
  });
});
