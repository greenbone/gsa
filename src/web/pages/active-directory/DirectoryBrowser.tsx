/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  type DirectoryComputer,
  type DirectoryNode,
  type DirectoryOverview,
} from 'gmp/models/active-directory';
import {
  type DirectoryGraph,
  emptyDirectoryGraph,
  beginDirectorySnapshot,
  getDirectoryComputerPaths,
  replaceDirectorySnapshot,
  mergeDirectoryGraph,
} from 'gmp/models/directory-graph';
import {IncompleteDirectoryResultsError} from 'gmp/models/directory-resolution';
import {isDefined} from 'gmp/utils/identity';
import ErrorPanel from 'web/components/error/ErrorPanel';
import Button from 'web/components/form/Button';
import Checkbox from 'web/components/form/Checkbox';
import InfoTip from 'web/components/info-tip/InfoTip';
import Column from 'web/components/layout/Column';
import Row from 'web/components/layout/Row';
import Loading from 'web/components/loading/Loading';
import {
  useGetActiveDirectoryOverview,
  useGetUnmatchedActiveDirectoryComputers,
  useResolveActiveDirectorySubtree,
} from 'web/hooks/use-query/active-directory';
import useCapabilities from 'web/hooks/useCapabilities';
import useTranslation from 'web/hooks/useTranslation';
import {
  getSelectedMembersOfIncompleteBranches,
  getBranchesByComputer,
  getDirectoryAncestorDns,
  mergeSelection,
  reconcileDirectorySelection,
  rememberDirectoryComputerDetails,
  selectedHostnames,
  applyDirectoryComputerDetails,
  type DirectoryComputerDetails,
  type DirectorySelection,
} from 'web/pages/active-directory/directory-selection';
import {summarizeDirectory} from 'web/pages/active-directory/directory-summary';
import {
  DirectoryFooter,
  DirectoryHeading,
  DirectoryScrollArea,
  DirectoryToolbar,
  DirectoryWorkspace,
} from 'web/pages/active-directory/DirectoryLayout';
import DirectoryTree from 'web/pages/active-directory/DirectoryTree';
import DiscoverySummary from 'web/pages/active-directory/DiscoverySummary';
import UnmatchedComputerList from 'web/pages/active-directory/UnmatchedComputerList';
import useDirectoryStickyHeader from 'web/pages/active-directory/useDirectoryStickyHeader';

interface DirectoryBrowserProps {
  sourceId: string;
  targetRevision?: number;
  onApply: (hosts: string[]) => void;
}

export const DirectoryBrowser = ({
  sourceId,
  targetRevision = 0,
  onApply,
}: DirectoryBrowserProps) => {
  const [_] = useTranslation();
  const capabilities = useCapabilities();
  const mayReadTargets = capabilities.mayOp('get_targets');
  const [unmatchedOnly, setUnmatchedOnly] = useState(false);
  const [unmatchedActivation, setUnmatchedActivation] = useState(0);
  const [showDisabled, setShowDisabled] = useState(false);
  const [showContainers, setShowContainers] = useState(false);
  const showUnmatched = mayReadTargets && unmatchedOnly;
  const unmatchedQuery = useGetUnmatchedActiveDirectoryComputers(
    sourceId,
    showUnmatched,
    showDisabled,
    unmatchedActivation,
    targetRevision,
  );
  const unmatchedListing = !unmatchedQuery?.isError
    ? unmatchedQuery?.data
    : undefined;
  const [listingVersion, setListingVersion] = useState(0);
  const directoryScrollAreaRef = useDirectoryStickyHeader(listingVersion);
  const listingVersionRef = useRef(0);
  const overviewQuery = useGetActiveDirectoryOverview(
    sourceId,
    showContainers,
    listingVersion,
  );
  const {data: overview} = overviewQuery;
  const [directoryState, setDirectoryState] = useState<{
    graph: DirectoryGraph;
    computerDetails: DirectoryComputerDetails;
    selection: DirectorySelection;
    observedOverview?: DirectoryOverview;
    observedUnmatched?: DirectoryOverview;
  }>(() => ({
    graph: emptyDirectoryGraph(),
    computerDetails: new Map(),
    selection: new Map(),
  }));
  const {
    graph,
    computerDetails,
    selection,
    observedOverview,
    observedUnmatched,
  } = directoryState;
  const updateSelection = useCallback(
    (update: (previous: DirectorySelection) => DirectorySelection) => {
      setDirectoryState(previous => {
        const next = update(previous.selection);
        return next === previous.selection
          ? previous
          : {...previous, selection: next};
      });
    },
    [],
  );
  // Closed listings remain in the membership graph but cannot own a visible row.
  const [expandedListings, setExpandedListings] = useState(
    () => new Map<string, DirectoryNode[]>(),
  );
  const registerVisibleListing = useCallback(
    (pathKey: string, nodes: DirectoryNode[]) => {
      setExpandedListings(previous => new Map(previous).set(pathKey, nodes));
      return () => {
        setExpandedListings(previous => {
          if (previous.get(pathKey) !== nodes) return previous;
          const remaining = new Map(previous);
          remaining.delete(pathKey);
          return remaining;
        });
      };
    },
    [],
  );
  const listingRevisions = useRef(new Map<string, number>());
  // Apply newly observed query results before the selection is rendered.
  let refreshedSelection = selection;
  let latestDetails = computerDetails;
  if (overview && overview !== observedOverview) {
    latestDetails = rememberDirectoryComputerDetails(
      latestDetails,
      overview.roots,
    );
    refreshedSelection = reconcileDirectorySelection(
      refreshedSelection,
      overview.roots,
    );
  }
  if (unmatchedListing && unmatchedListing !== observedUnmatched) {
    latestDetails = rememberDirectoryComputerDetails(
      latestDetails,
      unmatchedListing.roots,
    );
    refreshedSelection = reconcileDirectorySelection(
      refreshedSelection,
      unmatchedListing.roots,
    );
  }
  if (
    !showDisabled &&
    [...refreshedSelection.values()].some(({computer}) => computer.disabled)
  ) {
    refreshedSelection = new Map(
      [...refreshedSelection].filter(([, {computer}]) => !computer.disabled),
    );
  }
  if (
    refreshedSelection !== selection ||
    overview !== observedOverview ||
    unmatchedListing !== observedUnmatched
  ) {
    setDirectoryState({
      graph,
      computerDetails: latestDetails,
      selection: refreshedSelection,
      observedOverview: overview,
      observedUnmatched: unmatchedListing,
    });
  }
  const currentGraph = useMemo(() => {
    const snapshot = overview
      ? replaceDirectorySnapshot(
          graph,
          'directory-root',
          'overview',
          overview.roots,
          !overview.truncated,
        )
      : graph;
    const refreshedNodes = Object.values(snapshot.nodes).flatMap(node => {
      if (node.kind !== 'computer') return [];
      const computer = applyDirectoryComputerDetails(node, computerDetails);
      return computer === node ? [] : [[computer.id, computer] as const];
    });
    return refreshedNodes.length
      ? {
          ...snapshot,
          nodes: {...snapshot.nodes, ...Object.fromEntries(refreshedNodes)},
        }
      : snapshot;
  }, [computerDetails, graph, overview]);
  const unmatchedComputers = useMemo(() => {
    const computers = new Map<string, DirectoryComputer>();
    let matchingUnavailable = false;
    for (const node of unmatchedListing?.roots ?? []) {
      if (node.kind !== 'computer') continue;
      const computer = applyDirectoryComputerDetails(node, computerDetails);
      if (!showDisabled && computer.disabled) continue;
      if (!isDefined(computer.matchedTargets)) matchingUnavailable = true;
      else if (computer.matchedTargets.length === 0)
        computers.set(computer.id, computer);
    }
    return {computers: [...computers.values()], matchingUnavailable};
  }, [computerDetails, showDisabled, unmatchedListing]);
  const selected = [...refreshedSelection.values()].map(
    ({computer}) => computer,
  );
  const selectedComputerIds = new Set(selected.map(computer => computer.id));
  const computerPaths = useMemo(
    () =>
      getDirectoryComputerPaths(
        overview?.roots ?? [],
        expandedListings,
        true, // Rows apply the latest disabled status after choosing a display location.
      ),
    [overview, expandedListings],
  );
  const addSelected = (
    computers: DirectoryComputer[],
    path: string[],
    resolvedBranches?: ReadonlyMap<string, string[]>,
  ) => {
    setDirectoryState(previous => {
      const eligible = mergeSelection(
        [],
        computers.map(computer =>
          applyDirectoryComputerDetails(computer, previous.computerDetails),
        ),
        showDisabled,
      );
      if (eligible.length === 0) return previous;
      const next = new Map(previous.selection);
      for (const computer of eligible) {
        const {id} = computer;
        const branches = [
          ...(previous.selection.get(id)?.path ?? []),
          ...path,
          ...(resolvedBranches?.get(id) ?? []),
        ];
        next.set(id, {computer, path: [...new Set(branches)]});
      }
      return {...previous, selection: next};
    });
  };
  const removeSelected = (shouldRemove: (id: string) => boolean) => {
    updateSelection(
      previous => new Map([...previous].filter(([id]) => !shouldRemove(id))),
    );
  };
  const selectUnmatchedComputers = (
    computers: DirectoryComputer[],
    checked: boolean,
  ) => {
    if (checked) {
      addSelected(computers, []);
    } else {
      const ids = new Set(
        mergeSelection([], computers, showDisabled).map(({id}) => id),
      );
      removeSelected(id => ids.has(id));
    }
  };
  const [selectionError, setSelectionError] = useState<{
    node: DirectoryNode;
    error?: Error;
    path?: string[];
  }>();
  const onLoaded = useCallback(
    (owner: string, branchId: string, listing?: DirectoryOverview) => {
      if (listingVersion !== listingVersionRef.current) return;
      const revisions = listingRevisions.current;
      for (const id of [
        branchId,
        ...(listing?.roots.map(node => node.id) ?? []),
      ]) {
        revisions.set(id, (revisions.get(id) ?? 0) + 1);
      }
      setDirectoryState(previous => {
        if (!listing) {
          return {
            ...previous,
            graph: beginDirectorySnapshot(previous.graph, branchId, owner),
          };
        }
        if (previous.graph.branches[branchId]?.owner !== owner) return previous;
        return {
          ...previous,
          computerDetails: rememberDirectoryComputerDetails(
            previous.computerDetails,
            listing.roots,
          ),
          graph: replaceDirectorySnapshot(
            previous.graph,
            branchId,
            owner,
            listing.roots,
            !listing.truncated,
          ),
          selection: reconcileDirectorySelection(
            previous.selection,
            listing.roots,
          ),
        };
      });
    },
    [listingVersion],
  );
  const version = useRef(0);
  const {
    mutateAsync: resolveSubtree,
    reset: resetResolution,
    isPending: resolving,
  } = useResolveActiveDirectorySubtree();

  useEffect(
    () => () => {
      version.current += 1;
      resetResolution();
    },
    [resetResolution],
  );

  const summary = useMemo(
    () => summarizeDirectory(currentGraph),
    [currentGraph],
  );
  const {
    availableIncludingDisabled,
    completeMemberships,
    counts,
    isPartial,
    redundantBranchSummaries,
  } = summary;
  const selectedIncompleteMembers = useMemo(
    () =>
      getSelectedMembersOfIncompleteBranches(
        new Map(
          [...selection].map(([id, {computer, path}]) => {
            const ancestors = getDirectoryAncestorDns(computer.parentDn).filter(
              dn => {
                const kind = currentGraph.nodes[dn]?.kind;
                return kind === 'ou' || kind === 'container';
              },
            );
            return [id, [...path, ...ancestors]];
          }),
        ),
        summary.knownMembers,
        summary.completeMemberships,
      ),
    [currentGraph, selection, summary],
  );

  const select = async (
    node: DirectoryNode,
    checked: boolean,
    path?: string[],
  ) => {
    const currentVersion = ++version.current;
    setSelectionError(undefined);
    if (!checked) {
      const memberIds =
        node.kind === 'computer'
          ? new Set([node.id])
          : (selectedIncompleteMembers.get(node.id) ??
            new Set(completeMemberships[node.id]?.map(member => member.id)));
      removeSelected(id => memberIds.has(id));
      return;
    }
    if (node.kind === 'computer') {
      addSelected([node], path ?? []);
      return;
    }
    const branchPath = [...(path ?? []), node.id];
    const revisions = new Map(listingRevisions.current);
    try {
      const result = await resolveSubtree({
        sourceId,
        branchId: node.id,
        kind: node.kind,
        ...(showContainers ? {showContainers} : {}),
      });
      if (currentVersion === version.current) {
        const affectedIds = [
          ...branchPath,
          ...Object.keys(result.graph.branches),
          ...Object.keys(result.graph.nodes),
        ];
        if (
          affectedIds.some(
            id => listingRevisions.current.get(id) !== revisions.get(id),
          )
        )
          throw new Error(
            'Directory results changed. Your selection has been preserved. Retry selection.',
          );
        setDirectoryState(previous => ({
          ...previous,
          computerDetails: rememberDirectoryComputerDetails(
            previous.computerDetails,
            Object.values(result.graph.nodes),
          ),
          graph: mergeDirectoryGraph(previous.graph, result.graph),
          selection: reconcileDirectorySelection(
            previous.selection,
            Object.values(result.graph.nodes),
          ),
        }));
        addSelected(
          result.computers,
          branchPath,
          getBranchesByComputer(result.graph, node.id),
        );
      }
    } catch (error) {
      if (currentVersion === version.current) {
        setSelectionError({
          node,
          error: error instanceof Error ? error : undefined,
          path,
        });
      }
    } finally {
      if (currentVersion === version.current) resetResolution();
    }
  };

  const hosts = selectedHostnames(selected);
  const incompleteSelection =
    selectionError?.error instanceof IncompleteDirectoryResultsError;
  const selectableLoaded = incompleteSelection
    ? mergeSelection(
        [],
        summary.knownMembers[selectionError.node.id] ?? [],
        showDisabled,
      )
    : [];
  const unselectedLoaded = selectableLoaded.filter(
    computer => !selectedComputerIds.has(computer.id),
  );
  const selectionWarning = incompleteSelection
    ? {
        id: selectionError.node.id,
        path: selectionError.path,
        count: unselectedLoaded.length,
        hasSelectableComputers: selectableLoaded.length > 0,
        onSelectLoaded: () => {
          version.current += 1;
          setSelectionError(undefined);
          addSelected(
            unselectedLoaded,
            [...(selectionError.path ?? []), selectionError.node.id],
            getBranchesByComputer(currentGraph, selectionError.node.id),
          );
        },
      }
    : undefined;
  const activeQuery = showUnmatched ? unmatchedQuery : overviewQuery;
  const activeErrorMessage = showUnmatched
    ? _('Could not load computers without an AD scan target.')
    : _('Could not load Active Directory.');
  const activeErrorDetails =
    activeQuery?.error instanceof Error ? activeQuery.error.message : undefined;
  const retryActiveQuery = () => void activeQuery?.refetch();
  const isActiveQueryLoading =
    !activeQuery?.isError && Boolean(activeQuery?.isFetching);
  const selectUnmatchedComputer = (node: DirectoryComputer, checked: boolean) =>
    selectUnmatchedComputers([node], checked);
  const selectAllUnmatchedComputers = (checked: boolean) =>
    selectUnmatchedComputers(unmatchedComputers.computers, checked);
  const selectTreeNode = (
    node: DirectoryNode,
    checked: boolean,
    path?: string[],
  ) => void select(node, checked, path);
  const retrySelection = () => {
    if (selectionError)
      void select(selectionError.node, true, selectionError.path);
  };
  const unmatchedComputerList = unmatchedListing && (
    <UnmatchedComputerList
      computers={unmatchedComputers.computers}
      matchingUnavailable={unmatchedComputers.matchingUnavailable}
      selectedIds={selectedComputerIds}
      sourceId={sourceId}
      truncated={unmatchedListing.truncated}
      onSelect={selectUnmatchedComputer}
      onSelectAll={selectAllUnmatchedComputers}
    />
  );
  const directoryTree = !showUnmatched && overview && (
    <DirectoryTree
      key={listingVersion}
      computerDetails={computerDetails}
      computerPaths={computerPaths}
      memberships={completeMemberships}
      nodes={overview.roots}
      redundantBranchSummaries={redundantBranchSummaries}
      registerVisibleListing={registerVisibleListing}
      selectedIds={selectedComputerIds}
      selectedIncompleteMembers={selectedIncompleteMembers}
      selectionPending={resolving}
      selectionWarning={selectionWarning}
      showContainers={showContainers}
      showDisabled={showDisabled}
      sourceId={sourceId}
      onLoaded={onLoaded}
      onSelect={selectTreeNode}
    />
  );

  return (
    <Column flex={1} gap="md" mih={0} miw={0}>
      {overview && (
        <DiscoverySummary
          counts={
            showDisabled
              ? {...counts, available: availableIncludingDisabled}
              : counts
          }
          isPartial={isPartial}
          rootTruncated={overview.truncated}
          showDisabled={showDisabled}
          unmatched={
            showUnmatched
              ? {
                  count:
                    unmatchedListing && unmatchedComputers.computers.length,
                  selectableCount:
                    unmatchedListing &&
                    unmatchedComputers.computers.filter(
                      computer => computer.hostname,
                    ).length,
                  partial:
                    Boolean(unmatchedListing?.truncated) ||
                    unmatchedComputers.matchingUnavailable,
                  loading: Boolean(unmatchedQuery?.isFetching),
                }
              : undefined
          }
        />
      )}
      <DirectoryWorkspace flex={1} gap={0} mih={0}>
        <DirectoryToolbar
          aria-label={_('Directory controls')}
          flex="0 0 auto"
          gap="sm"
          justify="space-between"
          p="sm"
          role="group"
          wrap="wrap"
        >
          <DirectoryHeading>{_('Directory objects')}</DirectoryHeading>
          <Row align="start" flex="0 1 auto" gap="sm" miw={0} wrap="wrap">
            <Row align="start" gap="xxs" miw={0} wrap="nowrap">
              <Checkbox
                checked={showUnmatched}
                description={
                  mayReadTargets
                    ? undefined
                    : _(
                        'You need permission to read scan targets to use this filter.',
                      )
                }
                disabled={!mayReadTargets}
                title={_('Show only computers without an AD scan target')}
                onChange={value => {
                  version.current += 1;
                  if (value) setUnmatchedActivation(previous => previous + 1);
                  setUnmatchedOnly(value);
                  setSelectionError(undefined);
                  resetResolution();
                }}
              />
              <InfoTip
                ariaLabel={_('About computers without an AD scan target')}
              >
                {_('Matches use Active Directory scan targets you can see.')}
              </InfoTip>
            </Row>
            <Row align="center" gap="xxs" miw={0} wrap="nowrap">
              <Checkbox
                checked={showDisabled}
                title={_('Show disabled Active Directory objects')}
                onChange={value => {
                  version.current += 1;
                  if (showUnmatched)
                    setUnmatchedActivation(previous => previous + 1);
                  setShowDisabled(value);
                  setSelectionError(undefined);
                  resetResolution();
                }}
              />
              <InfoTip ariaLabel={_('About disabled Active Directory objects')}>
                {_(
                  'A disabled Active Directory account does not mean that the computer is offline or harmless. Only computers registered in Active Directory can be discovered.',
                )}
              </InfoTip>
            </Row>
            {!showUnmatched && (
              <Checkbox
                checked={showContainers}
                title={_('Show containers')}
                onChange={value => {
                  version.current += 1;
                  listingVersionRef.current += 1;
                  setListingVersion(listingVersionRef.current);
                  setShowContainers(value);
                  setDirectoryState(previous => ({
                    ...previous,
                    graph: {nodes: currentGraph.nodes, branches: {}},
                  }));
                  setSelectionError(undefined);
                  resetResolution();
                }}
              />
            )}
          </Row>
        </DirectoryToolbar>
        <DirectoryScrollArea
          ref={directoryScrollAreaRef}
          aria-label={_('Directory objects')}
          data-directory-scroll-area=""
          flex={1}
          gap="xs"
          pb="sm"
          pt="xxs"
          px="xxs"
          role="region"
        >
          {activeQuery?.isError && (
            <ErrorPanel
              action={{
                label: _('Retry'),
                onClick: retryActiveQuery,
                isLoading: activeQuery.isFetching,
              }}
              details={activeErrorDetails}
              message={activeErrorMessage}
            />
          )}
          {isActiveQueryLoading && (
            <Loading label={_('Loading Active Directory...')} />
          )}
          {unmatchedComputerList}
          {directoryTree}
        </DirectoryScrollArea>
        {selectionError && !incompleteSelection && (
          <ErrorPanel
            action={{
              label: _('Retry selection'),
              onClick: retrySelection,
              isLoading: resolving,
            }}
            details={selectionError.error?.message}
            message={_(
              'Could not resolve the selected OU/group. Your selection has been preserved.',
            )}
          />
        )}
        <DirectoryFooter
          aria-label={_('Selected hosts')}
          flex="0 0 auto"
          gap="sm"
          justify="space-between"
          px="sm"
          py="xs"
          role="group"
          wrap="wrap"
        >
          <Row gap="xs" wrap="wrap">
            <span aria-live="polite">
              {_('{{count}} hosts selected', {count: hosts.length})}
            </span>
            <InfoTip ariaLabel={_('Selecting hosts already in scan targets')}>
              {_('Computers already in scan targets can still be selected.')}
            </InfoTip>
          </Row>
          <Button
            aria-busy={resolving}
            disabled={
              resolving ||
              hosts.length === 0 ||
              !capabilities.mayCreate('target')
            }
            isLoading={resolving}
            styles={{
              inner: {height: 'auto'},
              label: {
                display: 'block',
                height: 'auto',
                lineHeight: 1.25,
                overflow: 'visible',
                whiteSpace: 'normal',
              },
            }}
            title={_('Add hosts to new target')}
            onClick={() => onApply(hosts)}
          />
        </DirectoryFooter>
      </DirectoryWorkspace>
    </Column>
  );
};

export default DirectoryBrowser;
