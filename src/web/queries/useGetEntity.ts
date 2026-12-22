/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useQuery} from '@tanstack/react-query';
import type Response from 'gmp/http/response';
import {type XmlMeta} from 'gmp/http/transform/fast-xml';
import {isDefined} from 'gmp/utils/identity';
import useGmp from 'web/hooks/useGmp';
import useSessionToken from 'web/hooks/useSessionToken';
import {
  createGmpQueryKey,
  matchesGmpQueryKeyPrefix,
  resolveRefetchInterval,
  transformRefetchIntervalFn,
  type RefetchIntervalFn,
} from 'web/queries/helpers';

interface UseGetEntityParams<TModel> {
  gmpMethod: (params: {id: string}) => Promise<Response<TModel, XmlMeta>>;
  queryId: string;
  id: string | undefined;
  queryKeyParts?: unknown[];
  refetchInterval?: number | false | RefetchIntervalFn<TModel>;
  staleTime?: number | ((query: {state: {data: TModel | undefined}}) => number);
  keepPreviousData?: boolean;
  gcTime?: number;
  enabled?: boolean;
  retry?: boolean;
  refetchOnWindowFocus?: boolean;
  refetchOnReconnect?: boolean;
}

const useGetEntity = <TModel>({
  gmpMethod,
  queryId,
  id,
  queryKeyParts,
  refetchInterval,
  staleTime,
  keepPreviousData = false,
  gcTime,
  enabled = true,
  retry,
  refetchOnWindowFocus,
  refetchOnReconnect,
}: UseGetEntityParams<TModel>) => {
  const gmp = useGmp();
  const token = useSessionToken();

  const settings = gmp.settings;
  const resolvedRefetchInterval =
    typeof refetchInterval === 'function'
      ? transformRefetchIntervalFn(refetchInterval, settings)
      : resolveRefetchInterval(refetchInterval, settings);

  return useQuery<TModel>({
    enabled: enabled && isDefined(token) && isDefined(id),
    queryKey: createGmpQueryKey(queryId, token, id, ...(queryKeyParts ?? [])),
    queryFn: async () => {
      const response = await gmpMethod({id: id as string});
      return response.data;
    },
    refetchInterval: resolvedRefetchInterval,
    staleTime,
    gcTime,
    ...(!isDefined(retry) ? {} : {retry}),
    ...(!isDefined(refetchOnWindowFocus) ? {} : {refetchOnWindowFocus}),
    ...(!isDefined(refetchOnReconnect) ? {} : {refetchOnReconnect}),
    placeholderData: keepPreviousData
      ? (previousData, previousQuery) =>
          matchesGmpQueryKeyPrefix(previousQuery?.queryKey, queryId, token, id)
            ? previousData
            : undefined
      : undefined,
  });
};

export default useGetEntity;
