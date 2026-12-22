/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type Request} from '@playwright/test';
import {type Page} from 'e2e/fixtures';
import {type filters} from 'e2e/user-settings/filter-defaults';
import {commandIs, expect} from 'e2e/user-settings/settings-helpers';

export type FilterTitle = (typeof filters)[number][0];

const destinations: Record<FilterTitle, [path: string, command: string]> = {
  'Agent Groups': ['/agent-groups', 'get_agent_groups'],
  Agents: ['/agents', 'get_agents'],
  Alerts: ['/alerts', 'get_alerts'],
  Audits: ['/audits', 'get_tasks'],
  'Audit Reports': ['/audit-reports', 'get_reports'],
  'CERT-Bund Advisories': ['/cert-bund-advisories', 'get_info'],
  Configs: ['/scan-configs', 'get_configs'],
  CPE: ['/cpes', 'get_info'],
  Credentials: ['/credentials', 'get_credentials'],
  CVE: ['/cves', 'get_info'],
  'DFN-CERT Advisories': ['/dfn-cert-advisories', 'get_info'],
  Filters: ['/filters', 'get_filters'],
  Groups: ['/groups', 'get_groups'],
  Hosts: ['/hosts', 'get_assets'],
  Notes: ['/notes', 'get_notes'],
  NVT: ['/nvts', 'get_info'],
  'Operating Systems': ['/operating-systems', 'get_assets'],
  Overrides: ['/overrides', 'get_overrides'],
  Permissions: ['/permissions', 'get_permissions'],
  Policies: ['/policies', 'get_configs'],
  'Port Lists': ['/port-lists', 'get_port_lists'],
  'Report Configs': ['/report-configs', 'get_report_configs'],
  'Report Formats': ['/report-formats', 'get_report_formats'],
  Reports: ['/reports', 'get_reports'],
  Results: ['/results', 'get_results'],
  Roles: ['/roles', 'get_roles'],
  Scanners: ['/scanners', 'get_scanners'],
  Schedules: ['/schedules', 'get_schedules'],
  Tags: ['/tags', 'get_tags'],
  Targets: ['/targets', 'get_targets'],
  Tasks: ['/tasks', 'get_tasks'],
  Tickets: ['/tickets', 'get_tickets'],
  'TLS Certificates': ['/tls-certificates', 'get_tls_certificates'],
  Users: ['/users', 'get_users'],
  Vulnerabilities: ['/vulnerabilities', 'get_vulns'],
};

export const inspectDestination = async (
  page: Page,
  title: FilterTitle,
  filterId: string,
  rows: number,
  mode: 'default' | 'cleared' | 'explicit',
  {inSession = false} = {},
) => {
  const [path, command] = destinations[title];
  const requests: URL[] = [];
  const record = (request: Request) => {
    const url = new URL(request.url());
    if (commandIs(url, command)) requests.push(url);
  };
  const carriesDefault = (url: URL) =>
    url.searchParams.get('filter_id') === filterId ||
    new RegExp(`(?:^|\\s)rows=${rows}(?:$|\\s)`).test(
      url.searchParams.get('filter') ?? '',
    );
  page.on('request', record);
  try {
    const explicit = `rows=${rows - 20}`;
    const target =
      mode === 'explicit'
        ? `${path}?filter=${encodeURIComponent(explicit)}`
        : path;
    if (inSession) {
      // Exercise the browser router without restarting the app for every row.
      // The caller reloads the document at the start of each settings phase.
      await page.evaluate(url => {
        window.history.pushState(
          {idx: (window.history.state?.idx ?? 0) + 1},
          '',
          url,
        );
        window.dispatchEvent(
          new PopStateEvent('popstate', {state: window.history.state}),
        );
      }, target);
    } else {
      await page.goto(target, {waitUntil: 'domcontentloaded'});
    }
    await expect(page).toHaveURL(url => url.pathname === path);
    await expect
      .poll(
        () => {
          if (mode === 'default') return requests.some(carriesDefault);
          if (mode === 'explicit') {
            return requests.some(url =>
              url.searchParams.get('filter')?.includes(explicit),
            );
          }
          return requests.length > 0;
        },
        {
          timeout: 5_000,
          message: `Expected a ${mode} filter request on ${path}`,
        },
      )
      .toBe(true);
    if (mode !== 'default') expect(requests.some(carriesDefault)).toBe(false);
  } catch (error) {
    if (requests.length === 0 && inSession) {
      // A list can reuse cached data after client navigation. Revisit it in a
      // fresh document so the request assertion still observes a real load.
      page.off('request', record);
      return inspectDestination(page, title, filterId, rows, mode);
    }
    if (requests.length === 0) {
      throw new Error(`${path} did not send a ${command} list request`);
    }
    throw error;
  } finally {
    page.off('request', record);
  }
};
