/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The navigation of the fork (docs/gsa-identidade-design.md, §6.3): the items of
// the useMenuPoints() of the upstream, placed by the map of the fork. The points
// come from the Menu.tsx itself, rendered with the capabilities and the keys of
// each case: the routes are never written by hand. The expected trees of the
// role User are written by hand on purpose: a change of the map that changes
// what that account sees has to fail here.

import {describe, expect, test} from '@gsa/testing';
import {rendererWith} from 'web/testing';
import Capabilities, {type Capability} from 'gmp/capabilities/capabilities';
import EverythingCapabilities from 'gmp/capabilities/everything';
import Features, {type Feature} from 'gmp/capabilities/features';
import {type MenuPoint, useMenuPoints} from 'web/components/menu/Menu';
import {
  USER_ROLE,
  USER_ROLE_ALL_FEATURES,
} from 'web/components/suricatoos/navigation/__tests__/fixtures/user-role';
import {
  buildNav,
  flattenMenuPoints,
  type NavTree,
  unplacedRoutes,
} from 'web/components/suricatoos/navigation/build-nav';

const ALL_FEATURES: Feature[] = [
  'ENABLE_AGENTS',
  'ENABLE_CONTAINER_SCANNING',
  'ENABLE_WEB_APPLICATION_SCANNING',
  'ENABLE_CREDENTIAL_STORES',
];

const pointsWith = (
  capabilities: Capabilities,
  features: Feature[],
  enableAssetManagement: boolean,
): MenuPoint[][] => {
  const {renderHook} = rendererWith({
    capabilities,
    features: new Features(features),
    gmp: {settings: {enableAssetManagement}},
    router: true,
  });
  return renderHook(() => useMenuPoints()).result.current;
};

// One line for each entry, in order: "link <route>" or "grupo <key>: <routes>";
// the last line is the menu of the user.
const summary = (tree: NavTree): string[] => [
  ...tree.entries.map(entry =>
    entry.kind === 'link'
      ? `link ${entry.item.to}`
      : `grupo ${entry.key}: ${entry.items.map(item => item.to).join(' ')}`,
  ),
  `usuário: ${tree.user.map(item => item.to).join(' ')}`,
];

const routesOf = (tree: NavTree): string[] => [
  ...tree.entries.flatMap(entry =>
    entry.kind === 'link' ? [entry.item.to] : entry.items.map(i => i.to),
  ),
  ...tree.user.map(item => item.to),
];

const USER_OFF = [
  'link /dashboards',
  'grupo scans: /tasks /schedules',
  'grupo findings: /results /vulnerabilities /notes /overrides /tickets',
  'link /reports',
  'grupo assets: /hosts /operating-systems /tls-certificates',
  'grupo endpoints: /endpoint-agents /downloads',
  'grupo compliance: /policies /audits /audit-reports',
  'grupo knowledge: /nvts /cves /cpes /cert-bund-advisories /dfn-cert-advisories',
  'grupo configuration: /targets /credentials /port-lists /scan-configs /alerts /report-configs /report-formats /scanners /filters /tags /permissions',
  'grupo system: /performance /feed-status',
  'link /ai-providers',
  'grupo help: /cvss-calculator /about',
  'usuário: /trashcan',
];

const USER_ON = USER_OFF.map(line =>
  line.startsWith('grupo assets:')
    ? 'grupo assets: /hosts /operating-systems /tls-certificates /asset-management'
    : line.startsWith('grupo configuration:')
      ? 'grupo configuration: /targets /oci-image-targets /web-application-targets /credentials /port-lists /scan-configs /alerts /report-configs /report-formats /scanners /filters /tags /permissions /agents /agent-installers'
      : line,
);

describe('the navigation of the fork', () => {
  test('parity of the routes: every route of the menu has exactly one place', () => {
    const points = pointsWith(new EverythingCapabilities(), ALL_FEATURES, true);
    const menuRoutes = flattenMenuPoints(points).map(item => item.to);
    expect(menuRoutes).toHaveLength(50);
    expect(unplacedRoutes(points), 'routes without a place in the map').toEqual(
      [],
    );
    const tree = buildNav(points);
    const placed = routesOf(tree).filter(to => to !== '/about');
    expect([...placed].sort()).toEqual([...menuRoutes].sort());
    expect(new Set(placed).size, 'a route placed twice').toBe(placed.length);
    expect(
      tree.entries.some(e => e.kind === 'group' && e.key === 'others'),
    ).toBe(false);
  });

  test('a route without a place falls into Others, before Help, and the test names it', () => {
    const points: MenuPoint[][] = [
      [{label: 'Dashboards', to: '/dashboards'}],
      [
        {
          label: 'Help',
          subNav: [{label: 'CVSS Calculator', to: '/cvss-calculator'}],
        },
      ],
      [{label: 'Something new', to: '/something-new'}],
    ];
    expect(unplacedRoutes(points)).toEqual(['/something-new']);
    expect(summary(buildNav(points))).toEqual([
      'link /dashboards',
      'grupo others: /something-new',
      'grupo help: /cvss-calculator /about',
      'usuário: ',
    ]);
  });

  test('the tree of the role User, with the keys of resource off', () => {
    const points = pointsWith(
      new Capabilities(USER_ROLE as Capability[]),
      [],
      false,
    );
    expect(summary(buildNav(points))).toEqual(USER_OFF);
  });

  test('the tree of the role User, with the four keys of resource on', () => {
    // The role has no get_agent_groups (GROUP in the name): no "Agent groups"
    // (correction 2 of the design, §6.3).
    const points = pointsWith(
      new Capabilities(USER_ROLE_ALL_FEATURES as Capability[]),
      ALL_FEATURES,
      true,
    );
    expect(summary(buildNav(points))).toEqual(USER_ON);
  });

  test('the capabilities of the role User are the ones of the gvmd', () => {
    expect(USER_ROLE).toHaveLength(114);
    expect(USER_ROLE_ALL_FEATURES).toHaveLength(129);
    for (const name of USER_ROLE_ALL_FEATURES) {
      expect(name, name).not.toMatch(/group|role|user|sync|describe_auth/);
    }
  });

  test('the item of the fork About is in Help, after the CVSS calculator', () => {
    const points = pointsWith(new EverythingCapabilities(), [], false);
    const help = buildNav(points).entries.find(
      e => e.kind === 'group' && e.key === 'help',
    );
    expect(help?.kind === 'group' && help.items.map(i => i.to)).toEqual([
      '/cvss-calculator',
      '/about',
    ]);
  });

  test('a group with a single item becomes a link with the label and the icon of the item', () => {
    const tree = buildNav(
      pointsWith(new Capabilities(USER_ROLE as Capability[]), [], false),
    );
    const ai = tree.entries.find(
      e => e.kind === 'link' && e.item.to === '/ai-providers',
    );
    expect(ai?.kind === 'link' && String(ai.item.label)).toBe('AI Providers');
    expect(ai?.kind === 'link' && ai.item.icon).toBeDefined();
  });
});
