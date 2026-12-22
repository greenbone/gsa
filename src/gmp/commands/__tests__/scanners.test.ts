/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import ScannersCommand from 'gmp/commands/scanners';
import {
  createActionResultResponse,
  createEntitiesResponse,
  createHttp,
  createHttpMany,
} from 'gmp/commands/testing';
import QueryFilter from 'gmp/models/filter/query-filter';
import Scanner, {
  OPENVAS_SCANNER_TYPE,
  OPENVASD_SCANNER_TYPE,
  SCAN_CLUSTER_OPENVASD_SCANNER_TYPE,
} from 'gmp/models/scanner';

describe('ScannersCommand tests', () => {
  test.each(['selected scanners', 'filtered scanners'])(
    'should skip the scan cluster scanner when deleting %s',
    async selection => {
      const cluster = Scanner.fromElement({_id: 'cluster', type: '12'});
      const scanner = Scanner.fromElement({
        _id: 'other',
        type: OPENVAS_SCANNER_TYPE,
      });
      expect(cluster.scannerType).toBe(SCAN_CLUSTER_OPENVASD_SCANNER_TYPE);

      const entitiesResponse = createEntitiesResponse('scanner', [
        {_id: 'cluster', type: '12'},
        {_id: 'other', type: OPENVAS_SCANNER_TYPE},
      ]);
      const deleteResponse = createActionResultResponse();
      const fakeHttp =
        selection === 'filtered scanners'
          ? createHttpMany([entitiesResponse, deleteResponse])
          : createHttp(deleteResponse);
      const cmd = new ScannersCommand(fakeHttp);
      const result =
        selection === 'filtered scanners'
          ? await cmd.deleteByFilter(QueryFilter.fromString('rows=-1'))
          : await cmd.delete([cluster, scanner]);

      expect(fakeHttp.request).toHaveBeenLastCalledWith('post', {
        data: {
          cmd: 'bulk_delete',
          resource_type: 'scanner',
          'bulk_selected:other': 1,
        },
      });
      expect(result.data).toEqual([scanner]);
    },
  );

  test('should send no delete request for a scan cluster only selection', async () => {
    const fakeHttp = createHttp(createActionResultResponse());
    const cmd = new ScannersCommand(fakeHttp);
    const result = await cmd.delete([
      new Scanner({
        id: 'cluster',
        scannerType: SCAN_CLUSTER_OPENVASD_SCANNER_TYPE,
      }),
    ]);

    expect(fakeHttp.request).not.toHaveBeenCalled();
    expect(result.data).toEqual([]);
  });

  test('should fetch with default params', async () => {
    const response = createEntitiesResponse('scanner', [
      {_id: '1', name: 'Scanner 1', type: OPENVASD_SCANNER_TYPE},
      {_id: '2', name: 'Scanner 2', type: OPENVAS_SCANNER_TYPE},
    ]);
    const fakeHttp = createHttp(response);

    const cmd = new ScannersCommand(fakeHttp);
    const result = await cmd.get();
    expect(fakeHttp.request).toHaveBeenCalledWith('get', {
      args: {cmd: 'get_scanners'},
    });
    expect(result.data).toEqual([
      new Scanner({
        id: '1',
        name: 'Scanner 1',
        scannerType: OPENVASD_SCANNER_TYPE,
      }),
      new Scanner({
        id: '2',
        name: 'Scanner 2',
        scannerType: OPENVAS_SCANNER_TYPE,
      }),
    ]);
  });

  test('should fetch with custom params', async () => {
    const response = createEntitiesResponse('scanner', [
      {_id: '3', name: 'Scanner 1', type: OPENVASD_SCANNER_TYPE},
    ]);
    const fakeHttp = createHttp(response);

    const cmd = new ScannersCommand(fakeHttp);
    const result = await cmd.get({filter: "name='Scanner 1'"});
    expect(fakeHttp.request).toHaveBeenCalledWith('get', {
      args: {cmd: 'get_scanners', filter: "name='Scanner 1'"},
    });
    expect(result.data).toEqual([
      new Scanner({
        id: '3',
        name: 'Scanner 1',
        scannerType: OPENVASD_SCANNER_TYPE,
      }),
    ]);
  });

  test('should all roles', async () => {
    const response = createEntitiesResponse('scanner', [
      {_id: '4', name: 'Scanner 1', type: OPENVASD_SCANNER_TYPE},
      {_id: '5', name: 'Scanner 2', type: OPENVAS_SCANNER_TYPE},
    ]);
    const fakeHttp = createHttp(response);

    const cmd = new ScannersCommand(fakeHttp);
    const result = await cmd.getAll();
    expect(fakeHttp.request).toHaveBeenCalledWith('get', {
      args: {cmd: 'get_scanners', filter: 'first=1 rows=-1'},
    });
    expect(result.data).toEqual([
      new Scanner({
        id: '4',
        name: 'Scanner 1',
        scannerType: OPENVASD_SCANNER_TYPE,
      }),
      new Scanner({
        id: '5',
        name: 'Scanner 2',
        scannerType: OPENVAS_SCANNER_TYPE,
      }),
    ]);
  });
});
