/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useId} from 'react';
import {useQueries, type UseQueryResult} from '@tanstack/react-query';
import {type DirectoryBranchParams} from 'gmp/commands/active-directory';
import {
  type DirectoryComputer,
  type DirectoryResolution,
  type DirectoryOverview,
} from 'gmp/models/active-directory';
import {
  type default as Credential,
  ACTIVE_DIRECTORY_CREDENTIAL_TYPE,
} from 'gmp/models/credential';
import {type FilterType} from 'gmp/models/filter';
import QueryFilter from 'gmp/models/filter/query-filter';
import {isDefined} from 'gmp/utils/identity';
import useGmp from 'web/hooks/useGmp';
import useSessionToken from 'web/hooks/useSessionToken';
import useGetEntities from 'web/queries/useGetEntities';
import useGetEntity from 'web/queries/useGetEntity';
import useGmpMutation from 'web/queries/useGmpMutation';

const freshQueryOptions = {
  staleTime: 0,
  gcTime: 0,
  refetchInterval: false,
  keepPreviousData: false,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

/** Scope each OR alternative so a user/saved filter cannot escape AD. */
export const activeDirectoryCredentialFilter = (
  filter: FilterType,
): QueryFilter => {
  const alternatives: string[][] = [[]];
  for (const term of QueryFilter.fromString(
    filter.toFilterCriteriaString(),
  ).getAllTerms()) {
    if (term.toString().toLowerCase() === 'or') alternatives.push([]);
    else alternatives[alternatives.length - 1].push(term.toString());
  }
  const criteria = alternatives
    .map(terms => `type=ad${terms.length ? ` and ${terms.join(' ')}` : ''}`)
    .join(' or ');
  // Materialize saved filters as terms; sending filter_id would bypass scope.
  return QueryFilter.fromString(`${criteria} ${filter.toFilterExtraString()}`);
};

export const useGetActiveDirectoryCredentials = (filter: FilterType) => {
  const gmp = useGmp();
  return useGetEntities<Credential>({
    ...freshQueryOptions,
    filter,
    queryId: 'get_ad_credentials',
    gmpMethod: () =>
      gmp.credentials.get({filter: activeDirectoryCredentialFilter(filter)}),
  });
};

export const useGetActiveDirectoryCredential = (id?: string) => {
  const gmp = useGmp();
  const opening = useId();
  return useGetEntity<Credential>({
    ...freshQueryOptions,
    id,
    queryId: 'get_ad_credential',
    queryKeyParts: [opening],
    gmpMethod: async ({id}) => {
      const response = await gmp.credential.get({id});
      if (
        response.data.id !== id ||
        response.data.credentialType !== ACTIVE_DIRECTORY_CREDENTIAL_TYPE
      ) {
        throw new Error('Active Directory credential is unavailable.');
      }
      return response;
    },
  });
};

export const useGetActiveDirectoryOverview = (
  sourceId: string,
  showContainers = false,
  listingVersion = 0,
) => {
  const gmp = useGmp();
  const scope = useId();
  return useGetEntity<DirectoryOverview>({
    ...freshQueryOptions,
    queryId: 'get_active_directory_overview',
    id: sourceId,
    queryKeyParts: [scope, listingVersion],
    gmpMethod: ({id}) =>
      gmp.activedirectory.getOverview({
        sourceId: id,
        ...(showContainers ? {showContainers} : {}),
      }),
  });
};

export const useGetActiveDirectoryChildren = ({
  sourceId,
  branchId,
  kind,
  showContainers,
}: DirectoryBranchParams) => {
  const gmp = useGmp();
  // Each opening gets a new key, including when a previous request has not
  // settled yet. Reopening cannot attach to that old in-flight request.
  const opening = useId();
  return useGetEntity<DirectoryOverview>({
    ...freshQueryOptions,
    queryId: 'get_active_directory_children',
    id: sourceId,
    queryKeyParts: [branchId, kind, opening],
    gmpMethod: ({id}) =>
      gmp.activedirectory.getChildren({
        sourceId: id,
        branchId,
        kind,
        ...(showContainers ? {showContainers} : {}),
      }),
  });
};

export const useGetUnmatchedActiveDirectoryComputers = (
  sourceId: string,
  enabled: boolean,
  includeDisabledComputers: boolean,
  activation: number,
  targetRevision: number,
): UseQueryResult<DirectoryOverview, unknown> | undefined => {
  const gmp = useGmp();
  const scope = useId();
  const token = useSessionToken();
  // Remove the observer when the filter closes so its listing can be released.
  const [query] = useQueries<{queryFnData: DirectoryOverview}[]>({
    queries:
      enabled && isDefined(token)
        ? [
            {
              ...freshQueryOptions,
              queryKey: [
                'get_active_directory_unmatched_computers',
                token,
                sourceId,
                scope,
                includeDisabledComputers,
                activation,
                targetRevision,
              ],
              queryFn: async () => {
                const response = await gmp.activedirectory.getObjects({
                  sourceId,
                  scope: 'subtree',
                  objectTypes: ['computer'],
                  targets: true,
                  tasks: false,
                  includeDisabledComputers,
                });
                return response.data;
              },
            },
          ]
        : [],
  });
  return query;
};

export const useGetActiveDirectoryComputerDetails = (
  sourceId: string,
  computerDn: string,
) => {
  const gmp = useGmp();
  const opening = useId();
  return useGetEntity<DirectoryComputer>({
    ...freshQueryOptions,
    id: sourceId,
    queryId: 'get_active_directory_computer_details',
    queryKeyParts: [computerDn, opening],
    gmpMethod: ({id}) =>
      gmp.activedirectory.getComputerDetails({sourceId: id, computerDn}),
  });
};

export const useResolveActiveDirectorySubtree = () => {
  const gmp = useGmp();
  return useGmpMutation<DirectoryBranchParams, DirectoryResolution>({
    gcTime: 0,
    retry: false,
    gmpMethod: async params =>
      (await gmp.activedirectory.resolveSubtree(params)).data,
  });
};
