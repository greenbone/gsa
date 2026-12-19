/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/// <reference types="node" />

import {describe, expect, test} from '@gsa/testing';
import {fireEvent, rendererWith, screen} from 'web/testing';
import i18next from 'i18next';
import fs from 'node:fs';
import path from 'node:path';
import EverythingCapabilities from 'gmp/capabilities/everything';
import Features from 'gmp/capabilities/features';
import {useMenuPoints} from 'web/components/menu/Menu';
import {buildNav} from 'web/components/suricatoos/navigation/build-nav';
import {NAV_LAYOUT} from 'web/components/suricatoos/navigation/nav-map';
import SurNavigation from 'web/components/suricatoos/shell/SurNavigation';

// The navigation of the fork drawn from the real points of the Menu.tsx, at a
// route of the page (the active items come from the route).
const Nav = () => <SurNavigation tree={buildNav(useMenuPoints())} />;

const renderAt = (route: string) => {
  const {render} = rendererWith({
    capabilities: new EverythingCapabilities(),
    features: new Features(['ENABLE_AGENTS']),
    gmp: {settings: {enableAssetManagement: true}},
    router: true,
    route,
  });
  return render(<Nav />);
};

const item = (label: string) =>
  screen.getByText(label).closest('[data-sur-nav-item]') as HTMLElement;

describe('SurNavigation', () => {
  test('the current page is not a link, and its group is open', () => {
    renderAt('/tasks');
    const tasks = item('Tasks');
    expect(tasks.tagName).toEqual('SPAN');
    expect(tasks).toHaveAttribute('aria-current', 'page');
    const scans = screen.getByRole('button', {name: 'Scans'});
    expect(scans).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', {name: 'Assets'})).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  test('on a detail, the item is still a link to the list, and it is marked', () => {
    renderAt('/task/123');
    const tasks = item('Tasks');
    expect(tasks.tagName).toEqual('A');
    expect(tasks).toHaveAttribute('href', '/tasks');
    expect(tasks).toHaveAttribute('data-active');
    expect(tasks).not.toHaveAttribute('aria-current');
  });

  test('the direct links are links, with their icon hidden from assistive technology', () => {
    renderAt('/tasks');
    const dashboards = screen.getByRole('link', {name: 'Dashboards'});
    expect(dashboards).toHaveAttribute('href', '/dashboards');
    expect(screen.getByRole('link', {name: 'Reports'})).toHaveAttribute(
      'href',
      '/reports',
    );
    for (const icon of dashboards.querySelectorAll('svg')) {
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    }
  });

  test('the external item is a plain link', () => {
    renderAt('/tasks');
    fireEvent.click(screen.getByRole('button', {name: 'Assets'}));
    const asset = item('Asset management');
    expect(asset.tagName).toEqual('A');
    expect(asset).toHaveAttribute('href', '/asset-management');
  });

  // Every route of the map, but the external one (Asset management, a page out of
  // the router): on its own page, its item is the page in use and its group is
  // open (rule 3 of §6.3). The pages the fork adds to the Menu.tsx went into
  // groups in F1, so they too have to mark themselves.
  test.each(
    NAV_LAYOUT.flatMap(entry =>
      entry.kind === 'link' ? [entry.to] : entry.routes,
    ).filter(route => route !== '/asset-management'),
  )('at %s, its item is the page in use and its group is open', route => {
    const {render} = rendererWith({
      capabilities: new EverythingCapabilities(),
      features: new Features([
        'ENABLE_AGENTS',
        'ENABLE_CONTAINER_SCANNING',
        'ENABLE_WEB_APPLICATION_SCANNING',
        'ENABLE_CREDENTIAL_STORES',
      ]),
      gmp: {settings: {enableAssetManagement: true}},
      router: true,
      route,
    });
    render(<Nav />);
    const current = document.querySelectorAll(
      '[data-sur-nav-item][aria-current="page"]',
    );
    expect(current).toHaveLength(1);
    const collapse = current[0].closest('.mantine-NavLink-collapse');
    const inGroup = NAV_LAYOUT.some(
      entry => entry.kind === 'group' && entry.routes.includes(route),
    );
    // with every capability, every group has more than one item
    expect(collapse !== null, 'inside the collapse of a group').toBe(inGroup);
    if (collapse) {
      expect(collapse.previousElementSibling).toHaveAttribute(
        'aria-expanded',
        'true',
      );
    }
  });

  test('the labels of pt-BR are in sentence case', async () => {
    const catalog = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), 'public/locales/gsa-pt_BR.json'),
        'utf8',
      ),
    );
    i18next.addResourceBundle('pt_BR', 'gsa', catalog, true, true);
    try {
      await i18next.changeLanguage('pt_BR');
      const {render} = rendererWith({
        capabilities: new EverythingCapabilities(),
        features: new Features([
          'ENABLE_WEB_APPLICATION_SCANNING',
          'ENABLE_CREDENTIAL_STORES',
        ]),
        gmp: {settings: {}},
        router: true,
        route: '/dashboards',
      });
      render(<Nav />);
      for (const group of [
        'Ativos',
        'Configuração',
        'Administração',
        'Conformidade',
      ]) {
        fireEvent.click(screen.getByRole('button', {name: group}));
      }
      for (const label of [
        'Sistemas operacionais',
        'Alvos de aplicação web',
        'Formatos de relatório',
        'Armazenamento de credenciais',
        'Relatórios de auditoria',
      ]) {
        expect(screen.getByText(label)).toBeInTheDocument();
      }
    } finally {
      i18next.removeResourceBundle('pt_BR', 'gsa');
      await i18next.changeLanguage('en');
    }
  });

  test('a group opens and closes by the keyboard, with Enter and with Space', async () => {
    const {userEvent} = renderAt('/dashboards');
    const scans = screen.getByRole('button', {name: 'Scans'});
    expect(scans).toHaveAttribute('aria-expanded', 'false');
    scans.focus();
    await userEvent.keyboard('{Enter}');
    expect(scans).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard(' ');
    expect(scans).toHaveAttribute('aria-expanded', 'false');
  });
});
