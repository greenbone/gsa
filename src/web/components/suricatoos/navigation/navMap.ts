/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type ElementType} from 'react';
import {
  Activity,
  BookOpen,
  CircleHelp,
  Ellipsis,
  FileCheck,
  FileText,
  Laptop,
  Server,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import {_l, type LazyTranslate} from 'gmp/locale/lang';

// The map of the navigation of the fork (docs/gsa-identidade-design.md, §6.3):
// where each route of the useMenuPoints() of the upstream goes, in the order of
// the table of the design. The permissions stay with the upstream: the map says
// where an item goes, never whether it shows. The labels are lazy (_l): they
// follow a change of the language, and a component draws them with String().

export type Label = string | LazyTranslate;
export type NavIcon = ElementType;
export type GroupKey =
  | 'scans'
  | 'findings'
  | 'assets'
  | 'endpoints'
  | 'compliance'
  | 'knowledge'
  | 'configuration'
  | 'system'
  | 'administration'
  | 'others'
  | 'help';

export type LayoutEntry =
  | {kind: 'link'; to: string; icon?: NavIcon}
  | {
      kind: 'group';
      key: GroupKey;
      label: Label;
      icon: NavIcon;
      routes: string[];
    };

export interface ForkItem {
  group: GroupKey;
  item: {to: string; label: Label; icon?: NavIcon};
}

export const NAV_LAYOUT: LayoutEntry[] = [
  {kind: 'link', to: '/dashboards'},
  {
    kind: 'group',
    key: 'scans',
    label: _l('Scans'),
    icon: ShieldCheck,
    routes: ['/tasks', '/schedules'],
  },
  {
    kind: 'group',
    key: 'findings',
    label: _l('Findings and remediation'),
    icon: ShieldAlert,
    routes: [
      '/results',
      '/vulnerabilities',
      '/notes',
      '/overrides',
      '/tickets',
    ],
  },
  {kind: 'link', to: '/reports', icon: FileText},
  {
    kind: 'group',
    key: 'assets',
    label: _l('Assets'),
    icon: Server,
    routes: [
      '/hosts',
      '/operating-systems',
      '/tls-certificates',
      '/asset-management',
    ],
  },
  {
    kind: 'group',
    key: 'endpoints',
    label: _l('Endpoints'),
    icon: Laptop,
    routes: ['/endpoint-agents', '/downloads'],
  },
  {
    kind: 'group',
    key: 'compliance',
    label: _l('Compliance'),
    icon: FileCheck,
    routes: ['/policies', '/audits', '/audit-reports'],
  },
  {
    kind: 'group',
    key: 'knowledge',
    label: _l('Knowledge base'),
    icon: BookOpen,
    routes: [
      '/nvts',
      '/cves',
      '/cpes',
      '/cert-bund-advisories',
      '/dfn-cert-advisories',
    ],
  },
  {
    kind: 'group',
    key: 'configuration',
    label: _l('Configuration'),
    icon: Wrench,
    routes: [
      '/targets',
      '/oci-image-targets',
      '/web-application-targets',
      '/credentials',
      '/port-lists',
      '/scan-configs',
      '/alerts',
      '/report-configs',
      '/report-formats',
      '/scanners',
      '/filters',
      '/tags',
      '/permissions',
      '/agents',
      '/agent-groups',
      '/agent-installers',
    ],
  },
  {
    kind: 'group',
    key: 'system',
    label: _l('System'),
    icon: Activity,
    routes: ['/performance', '/feed-status'],
  },
  {
    kind: 'group',
    key: 'administration',
    label: _l('Administration'),
    icon: SlidersHorizontal,
    routes: [
      '/users',
      '/groups',
      '/roles',
      '/ldap',
      '/radius',
      '/credential-store',
      '/ai-providers',
    ],
  },
  {
    kind: 'group',
    key: 'help',
    label: _l('Help'),
    icon: CircleHelp,
    routes: ['/cvss-calculator'],
  },
];

// The group of the routes the map does not know: shown before Help, so a new
// item of the upstream does not vanish (rule 6).
export const OTHERS_GROUP: {key: GroupKey; label: Label; icon: NavIcon} = {
  key: 'others',
  label: _l('Others'),
  icon: Ellipsis,
};

// The trash of each user goes to the menu of the user.
export const USER_MENU_ROUTES: string[] = ['/trashcan'];

// The shorter labels inside a group; the title of the page does not change.
export const ITEM_LABELS: Record<string, Label> = {
  '/policies': _l('Policies'),
  '/audits': _l('Audits'),
  '/audit-reports': _l('Audit Reports'),
  '/asset-management': _l('Asset management'),
};

// The items the fork adds and that do not come from the Menu.tsx (rule 7).
export const FORK_ITEMS: ForkItem[] = [
  {group: 'help', item: {to: '/about', label: _l('About')}},
];
