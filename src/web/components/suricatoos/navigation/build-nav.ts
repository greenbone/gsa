/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type MenuPoint} from 'web/components/menu/Menu';
import {
  FORK_ITEMS,
  type GroupKey,
  ITEM_LABELS,
  type Label,
  NAV_LAYOUT,
  type NavIcon,
  OTHERS_GROUP,
  USER_MENU_ROUTES,
} from 'web/components/suricatoos/navigation/nav-map';

export interface NavItem {
  to: string;
  label: Label;
  icon?: NavIcon;
  isExternal?: boolean;
  active?: boolean;
  isPathMatch?: boolean;
}

export type NavEntry =
  | {kind: 'link'; item: NavItem}
  | {
      kind: 'group';
      key: GroupKey;
      label: Label;
      icon: NavIcon;
      items: NavItem[];
    };

export interface NavTree {
  entries: NavEntry[];
  user: NavItem[];
}

const PLACED = new Set<string>([
  ...NAV_LAYOUT.flatMap(entry =>
    entry.kind === 'link' ? [entry.to] : entry.routes,
  ),
  ...USER_MENU_ROUTES,
]);

/**
 * The items of the three blocks of the useMenuPoints(), in order: each point
 * with a route, and the items of each group; a group, which has no route of its
 * own, does not come out.
 */
export const flattenMenuPoints = (points: MenuPoint[][]): NavItem[] =>
  points
    .flat()
    .filter(Boolean)
    .flatMap(
      point => (point.subNav ?? (point.to ? [point] : [])) as MenuPoint[],
    )
    .filter(point => Boolean(point) && Boolean(point.to))
    .map(point => ({
      to: point.to as string,
      label: point.label,
      icon: point.icon,
      isExternal: point.isExternal,
      active: point.active,
      isPathMatch: point.isPathMatch,
    }));

/** The routes of the menu that the map does not place. */
export const unplacedRoutes = (points: MenuPoint[][]): string[] =>
  flattenMenuPoints(points)
    .map(item => item.to)
    .filter(to => !PLACED.has(to));

const withLabelOfTheMap = (item: NavItem): NavItem =>
  Object.prototype.hasOwnProperty.call(ITEM_LABELS, item.to)
    ? {...item, label: ITEM_LABELS[item.to]}
    : item;

/**
 * The navigation of the fork, by the rules of §6.3: the map in its order; a
 * group shows only with an item (rule 4), and with a single one becomes a link
 * with the label and the icon of the item (rule 5); a route the map does not
 * know goes to "Others", before Help, even when alone, so it is seen (rule 6);
 * the items of the fork go to their groups (rule 7); the trash goes to the menu
 * of the user.
 */
export const buildNav = (points: MenuPoint[][]): NavTree => {
  const byRoute = new Map<string, NavItem>();
  for (const item of flattenMenuPoints(points)) {
    byRoute.set(item.to, withLabelOfTheMap(item));
  }
  const others = [...byRoute.values()].filter(item => !PLACED.has(item.to));

  const entries: NavEntry[] = [];
  for (const entry of NAV_LAYOUT) {
    if (entry.kind === 'link') {
      const item = byRoute.get(entry.to);
      if (item) {
        entries.push({
          kind: 'link',
          item: {...item, icon: entry.icon ?? item.icon},
        });
      }
      continue;
    }
    if (entry.key === 'help' && others.length > 0) {
      entries.push({kind: 'group', ...OTHERS_GROUP, items: others});
    }
    const items = [
      ...entry.routes
        .map(to => byRoute.get(to))
        .filter((item): item is NavItem => item !== undefined),
      ...FORK_ITEMS.filter(fork => fork.group === entry.key).map(
        fork => fork.item,
      ),
    ];
    if (items.length === 1) {
      entries.push({
        kind: 'link',
        item: {...items[0], icon: items[0].icon ?? entry.icon},
      });
    } else if (items.length > 1) {
      entries.push({
        kind: 'group',
        key: entry.key,
        label: entry.label,
        icon: entry.icon,
        items,
      });
    }
  }

  const user = USER_MENU_ROUTES.map(to => byRoute.get(to)).filter(
    (item): item is NavItem => item !== undefined,
  );
  return {entries, user};
};
