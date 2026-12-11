/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {testing} from '@gsa/testing';
import {type Mock} from 'vitest';
import {type default as Http, type HttpOptions} from 'gmp/http/http';
import Response, {type Meta} from 'gmp/http/response';
import {type FilterType} from 'gmp/models/filter';
import {type FilterResponseElement} from 'gmp/models/filter/query-filter';
import {type Element} from 'gmp/models/model';
import {isDefined} from 'gmp/utils/identity';

type MockHttp = Http & {
  request: Mock;
  enableTokenRefresh: Mock;
  prepareLogout: Mock;
  refreshSession: Mock;
};

interface ActionResultResponse {
  action?: string;
  id?: string;
  message?: string;
}

const entitiesRange = {
  _start: '1',
  _max: '1000',
};

const createEntitiesCounts = (entities: Element[]) => ({
  __text: entities.length,
  _filtered: entities.length,
  _page: entities.length,
});

export const createPlainResponse = <TData = Element>(
  data: TData = {} as TData,
) => new Response<TData>(data);

export const createResponse = <TData = Element>(data: TData = {} as TData) =>
  createPlainResponse({
    envelope: data,
  });

export const createEntitiesResponse = (
  name: string,
  entities: Element[],
  {
    getName = `get_${name}s`,
    responseName = `get_${name}s_response`,
    pluralName = `${name}s`,
    countName = `${name}_count`,
  }: {
    getName?: string;
    responseName?: string;
    pluralName?: string;
    countName?: string;
  } = {},
) =>
  createResponse({
    [getName]: {
      [responseName]: {
        [name]: entities,
        [pluralName]: entitiesRange,
        [countName]: createEntitiesCounts(entities),
      },
    },
  });

export const createEntitiesResponseWithFilter = (
  name: string,
  entities: Element[],
  filter: FilterType,
  {
    getName = `get_${name}s`,
    responseName = `get_${name}s_response`,
    pluralName = `${name}s`,
    countName = `${name}_count`,
  }: {
    getName?: string;
    responseName?: string;
    pluralName?: string;
    countName?: string;
  } = {},
) => {
  const filterData: FilterResponseElement = {
    term: filter.toFilterString(),
  };
  if (isDefined(filter.id)) {
    filterData._id = filter.id;
  }
  const keywords = filter.getAllTerms().map(term => ({
    column: term.keyword,
    relation: term.relation,
    value: isDefined(term.value) ? String(term.value) : undefined,
  }));
  if (keywords.length > 0) {
    filterData.keywords = {keyword: keywords};
  }
  return createResponse({
    [getName]: {
      [responseName]: {
        [name]: entities,
        [pluralName]: entitiesRange,
        [countName]: createEntitiesCounts(entities),
        filters: filterData,
      },
    },
  });
};

export const createEntityResponse = (
  name: string,
  entity?: Element,
  {
    getName = `get_${name}`,
    responseName = `get_${name}s_response`,
  }: {
    getName?: string;
    responseName?: string;
  } = {},
) =>
  createResponse({
    [getName]: {
      [responseName]: {
        [name]: entity,
      },
    },
  });

export const createActionResultResponse = ({
  action = 'ipsum',
  id = 'foo',
  message = 'OK',
}: ActionResultResponse = {}) =>
  createResponse({
    action_result: {
      action,
      id,
      message,
    },
  });

export const createAggregatesResponse = (data = {}) =>
  createResponse({
    get_aggregate: {
      get_aggregates_response: {
        aggregate: data,
      },
    },
  });

export const createInfoResponse = (infoData: Element) =>
  createEntityResponse('info', [infoData] as unknown as Element, {
    responseName: 'get_info_response',
  });

export const createInfoEntitiesResponse = (entities: Element[]) =>
  createEntitiesResponse('info', entities, {
    getName: 'get_info',
    responseName: 'get_info_response',
  });

export const createHttp = <TData = Element, TMeta extends Meta = Meta>(
  response?: TData | Response<TData, TMeta>,
  options: Partial<HttpOptions> = {},
) =>
  ({
    enableTokenRefresh: testing.fn(),
    prepareLogout: testing.fn().mockResolvedValue(undefined),
    refreshSession: testing.fn().mockResolvedValue(undefined),
    request: testing.fn().mockResolvedValue(response),
    ...options,
  }) as unknown as MockHttp;

export const createHttpError = (
  error: Error,
  options: Partial<HttpOptions> = {},
) =>
  ({
    enableTokenRefresh: testing.fn(),
    prepareLogout: testing.fn().mockResolvedValue(undefined),
    refreshSession: testing.fn().mockResolvedValue(undefined),
    request: testing.fn().mockRejectedValue(error),
    ...options,
  }) as unknown as MockHttp;

export const createHttpMany = (responses: Element[] | Response[]) => {
  let i = 0;
  return {
    enableTokenRefresh: testing.fn(),
    prepareLogout: testing.fn().mockResolvedValue(undefined),
    refreshSession: testing.fn().mockResolvedValue(undefined),
    request: testing
      .fn()
      .mockImplementation(() => Promise.resolve(responses[i++])),
  } as unknown as MockHttp;
};
