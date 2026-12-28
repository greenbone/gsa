/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  type DirectoryComputer,
  type DirectoryNode,
} from 'gmp/models/active-directory';
import {
  type DirectoryGraph,
  getDirectoryMembers,
} from 'gmp/models/directory-graph';
import {isDefined} from 'gmp/utils/identity';

export type DirectorySelection = Map<
  string,
  {computer: DirectoryComputer; path: string[]}
>;

export type DirectoryComputerDetails = ReadonlyMap<
  string,
  Pick<DirectoryComputer, 'hostname' | 'disabled'>
>;

export const rememberDirectoryComputerDetails = (
  previous: DirectoryComputerDetails,
  nodes: readonly DirectoryNode[],
): DirectoryComputerDetails => {
  let updated:
    | Map<string, Pick<DirectoryComputer, 'hostname' | 'disabled'>>
    | undefined;
  for (const node of nodes) {
    if (node.kind !== 'computer') continue;
    const details = (updated ?? previous).get(node.id);
    if (
      details &&
      details.hostname === node.hostname &&
      details.disabled === node.disabled
    )
      continue;
    updated ??= new Map(previous);
    updated.set(node.id, {hostname: node.hostname, disabled: node.disabled});
  }
  return updated ?? previous;
};

export const applyDirectoryComputerDetails = (
  computer: DirectoryComputer,
  latest: DirectoryComputerDetails,
): DirectoryComputer => {
  const details = latest.get(computer.id);
  if (
    !details ||
    (details.hostname === computer.hostname &&
      details.disabled === computer.disabled)
  )
    return computer;
  return {...computer, ...details};
};

/** Reconcile only computers present in an accepted listing. */
export const reconcileDirectorySelection = (
  selection: DirectorySelection,
  nodes: readonly DirectoryNode[],
) => {
  let updated = selection;
  for (const computer of nodes) {
    if (computer.kind !== 'computer') continue;
    const entry = selection.get(computer.id);
    if (!entry || entry.computer === computer) continue;

    if (updated === selection) updated = new Map(selection);
    if (computer.hostname) updated.set(computer.id, {...entry, computer});
    else updated.delete(computer.id);
  }
  return updated;
};

/** Parent DN suffixes use the same spelling as the directory object's ID. */
export const getDirectoryAncestorDns = (parentDn: string) => {
  if (!parentDn) return [];
  const ancestors = [parentDn];
  for (let index = 0; index < parentDn.length; index += 1) {
    if (parentDn[index] === '\\') index += 1;
    else if (parentDn[index] === ',') ancestors.push(parentDn.slice(index + 1));
  }
  return ancestors;
};

export const getBranchesByComputer = (
  graph: DirectoryGraph,
  rootId: string,
) => {
  const branchesByComputer = new Map<string, string[]>();
  const root = getDirectoryMembers(graph, rootId);
  for (const branchId of root.branchIds) {
    const {computers} =
      branchId === rootId ? root : getDirectoryMembers(graph, branchId);
    for (const {id} of computers) {
      const branches = branchesByComputer.get(id);
      if (branches) branches.push(branchId);
      else branchesByComputer.set(id, [branchId]);
    }
  }
  return branchesByComputer;
};

export const getSelectedMembersOfIncompleteBranches = (
  selectedPaths: ReadonlyMap<string, readonly string[]>,
  knownMembers: Record<string, DirectoryComputer[]>,
  completeMemberships: Record<string, DirectoryComputer[]>,
) => {
  const selectedMembers = new Map<string, Set<string>>();
  const addMember = (branchId: string, computerId: string) => {
    const members = selectedMembers.get(branchId) ?? new Set<string>();
    members.add(computerId);
    selectedMembers.set(branchId, members);
  };

  for (const [branchId, members] of Object.entries(knownMembers)) {
    if (isDefined(completeMemberships[branchId])) continue;
    for (const {id} of members) {
      if (selectedPaths.has(id)) addMember(branchId, id);
    }
  }
  for (const [id, path] of selectedPaths) {
    for (const branchId of path) {
      if (!isDefined(completeMemberships[branchId])) addMember(branchId, id);
    }
  }
  return selectedMembers;
};

export const getBranchSelectionSummary = (
  members: DirectoryComputer[] | undefined,
  selectedIds: ReadonlySet<string>,
  showDisabled: boolean,
) => {
  let eligibleCount = 0;
  let selectedCount = 0;
  for (const computer of members ?? []) {
    if (!computer.hostname || (!showDisabled && computer.disabled)) continue;
    eligibleCount++;
    if (selectedIds.has(computer.id)) selectedCount++;
  }
  return {
    total: members?.length,
    selectableCount: eligibleCount,
    selectedCount,
    checked: eligibleCount > 0 && selectedCount === eligibleCount,
    indeterminate: selectedCount > 0 && selectedCount < eligibleCount,
  };
};

export const mergeSelection = (
  selected: DirectoryComputer[],
  added: DirectoryComputer[],
  showDisabled: boolean,
) =>
  Array.from(
    new Map(
      [...selected, ...added]
        .filter(
          computer => computer.hostname && (showDisabled || !computer.disabled),
        )
        .map(computer => [computer.id, computer]),
    ).values(),
  );

export const selectedHostnames = (selected: DirectoryComputer[]) =>
  Array.from(
    new Set(
      selected.flatMap(computer =>
        computer.hostname ? [computer.hostname.toLowerCase()] : [],
      ),
    ),
  );
