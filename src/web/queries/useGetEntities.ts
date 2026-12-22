/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useMemo} from 'react';
import {useQuery} from '@tanstack/react-query';
import type CollectionCounts from 'gmp/collection/collection-counts';
import {type EntitiesMeta} from 'gmp/commands/entities';
import {type HttpCommandInputParams} from 'gmp/commands/http';
import type Response from 'gmp/http/response';
import {type FilterType} from 'gmp/models/filter';
import {isDefined, hasValue} from 'gmp/utils/identity';
import useGmp from 'web/hooks/useGmp';
import useSessionToken from 'web/hooks/useSessionToken';
import {
  createGmpQueryKey,
  matchesGmpQueryKeyPrefix,
  resolveRefetchInterval,
  transformRefetchIntervalFn,
  type RefetchIntervalFn,
} from 'web/queries/helpers';

type GmpMethodParams = HttpCommandInputParams;

export interface UseGetEntitiesReturn<T> {
  entities: T[];
  entitiesCounts: CollectionCounts;
  filterType?: FilterType;
}

export type UseGetEntitiesRefetchInterval<TModel> =
  | number
  | false
  | RefetchIntervalFn<UseGetEntitiesReturn<TModel>>;

interface UseGetEntitiesParams<
  TModel,
  TInput extends GmpMethodParams = GmpMethodParams,
> {
  gmpMethod: (input: TInput) => Promise<Response<TModel[], EntitiesMeta>>;
  queryId: string;
  filter?: FilterType;
  enabled?: boolean;
  refetchInterval?: UseGetEntitiesRefetchInterval<TModel>;
  keepPreviousData?: boolean;
  staleTime?: number;
  gcTime?: number;
  queryKeyParts?: unknown[];
  retry?: boolean;
  refetchOnWindowFocus?: boolean;
  refetchOnReconnect?: boolean;
}

const useGetEntities = <
  TModel,
  TInput extends GmpMethodParams = GmpMethodParams,
>({
  gmpMethod,
  queryId,
  filter,
  enabled = true,
  refetchInterval,
  keepPreviousData = false,
  staleTime,
  gcTime,
  queryKeyParts,
  retry,
  refetchOnWindowFocus,
  refetchOnReconnect,
}: UseGetEntitiesParams<TModel, TInput>) => {
  const gmp = useGmp();
  const token = useSessionToken();

  const settings = gmp.settings;
  const resolvedRefetchInterval =
    typeof refetchInterval === 'function'
      ? transformRefetchIntervalFn(refetchInterval, settings)
      : resolveRefetchInterval(refetchInterval, settings);

  const {
    error,
    data,
    dataUpdatedAt,
    errorUpdateCount,
    errorUpdatedAt,
    failureCount,
    failureReason,
    fetchStatus,
    isEnabled,
    isError,
    isFetched,
    isFetchedAfterMount,
    isFetching,
    isLoading,
    isLoadingError,
    isPaused,
    isPending,
    isPlaceholderData,
    isRefetchError,
    isRefetching,
    isStale,
    isSuccess,
    refetch,
    status,
  } = useQuery<UseGetEntitiesReturn<TModel>>({
    enabled: enabled && Boolean(token),
    queryKey: createGmpQueryKey(
      queryId,
      token,
      filter?.toFilterString(),
      ...(queryKeyParts ?? []),
    ),
    queryFn: async () => {
      const response = await gmpMethod({filter} as TInput);
      const entities = response.data;
      const entitiesCounts = response.meta.counts;
      const responseFilter = response.meta.filter;
      return {
        entities,
        entitiesCounts,
        filter: responseFilter,
      };
    },
    refetchInterval: resolvedRefetchInterval,
    ...(!isDefined(retry) ? {} : {retry}),
    ...(!isDefined(refetchOnWindowFocus) ? {} : {refetchOnWindowFocus}),
    ...(!isDefined(refetchOnReconnect) ? {} : {refetchOnReconnect}),
    staleTime:
      staleTime ?? (resolvedRefetchInterval === false ? Infinity : undefined),
    gcTime:
      gcTime ??
      (staleTime === Infinity || resolvedRefetchInterval === false
        ? Infinity
        : undefined),
    placeholderData: keepPreviousData
      ? (previousData, previousQuery) =>
          matchesGmpQueryKeyPrefix(previousQuery?.queryKey, queryId, token)
            ? previousData
            : undefined
      : undefined,
  });
  const normalizedError = hasValue(error) ? error : undefined;
  return useMemo(
    // Use useMemo to memoize the returned query object based on its dependencies
    // to not trigger unnecessary re-renders
    () => ({
      data,
      dataUpdatedAt,
      error: normalizedError,
      errorUpdateCount,
      errorUpdatedAt,
      failureCount,
      failureReason,
      fetchStatus,
      isEnabled,
      isError,
      isFetched,
      isFetchedAfterMount,
      isFetching,
      isLoading,
      isLoadingError,
      isPaused,
      isPending,
      isPlaceholderData,
      isRefetchError,
      isRefetching,
      isStale,
      isSuccess,
      refetch,
      status,
    }),
    [
      data,
      dataUpdatedAt,
      errorUpdateCount,
      errorUpdatedAt,
      failureCount,
      failureReason,
      fetchStatus,
      isEnabled,
      isError,
      isFetched,
      isFetchedAfterMount,
      isFetching,
      isLoading,
      isLoadingError,
      isPaused,
      isPending,
      isPlaceholderData,
      isRefetchError,
      isRefetching,
      isStale,
      isSuccess,
      refetch,
      status,
      normalizedError,
    ],
  );
};

export default useGetEntities;
