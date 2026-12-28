/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing, onTestFinished} from '@gsa/testing';
import ScanConfigCommand, {
  convert,
  convertPreferences,
  convertSelect,
  type ScanConfigFamilyTrends,
  type ScanConfigNvtsSelected,
} from 'gmp/commands/scan-config';
import {
  createEntityResponse,
  createHttp,
  createHttpMany,
  createActionResultResponse,
  createResponse,
} from 'gmp/commands/testing';
import logger from 'gmp/log';
import {
  SCANCONFIG_TREND_STATIC,
  SCANCONFIG_TREND_DYNAMIC,
} from 'gmp/models/scan-config';
import {YES_VALUE, NO_VALUE, type YesNo} from 'gmp/parser';

describe('convertPreferences tests', () => {
  test('should convert preferences', () => {
    const preferenceValues = {
      'foo Password:': {
        id: 1,
        value: undefined,
        type: 'password',
      },
      'foo Username:': {
        id: 2,
        value: 'user',
        type: 'entry',
      },
      bar: {
        id: 3,
        value: 'foo',
        type: 'password',
      },
      foo: {
        id: 4,
        type: 'file',
        value: 'ABC',
      },
    };

    expect(convertPreferences(preferenceValues, '1.2.3')).toEqual({
      'file:1.2.3:4:file:foo': 'yes',
      'password:1.2.3:3:password:bar': 'yes',
      'preference:1.2.3:2:entry:foo Username:': 'user',
      'preference:1.2.3:3:password:bar': 'foo',
      'preference:1.2.3:4:file:foo': 'ABC',
    });
  });

  test('should return empty object if preferences are empty', () => {
    expect(convertPreferences(undefined, '1.2.3')).toEqual({});
    expect(convertPreferences({}, '1.2.3')).toEqual({});
  });
});

describe('convert tests', () => {
  test('should convert values with prefix', () => {
    const values = {
      foo: 'bar',
      baz: 123,
    };
    const prefix = 'prefix_';
    const expected = {
      prefix_foo: 'bar',
      prefix_baz: 123,
    };
    expect(convert(values, prefix)).toEqual(expected);
  });

  test('should return empty object if values are empty', () => {
    expect(convert({}, 'prefix_')).toEqual({});
  });
});

describe('convertSelect tests', () => {
  test('should convert select values with prefix', () => {
    const values: ScanConfigNvtsSelected = {
      foo: YES_VALUE,
      bar: NO_VALUE,
      baz: YES_VALUE,
    };
    const prefix = 'select_';
    const expected = {
      select_foo: YES_VALUE,
      select_baz: YES_VALUE,
    };
    expect(convertSelect(values, prefix)).toEqual(expected);
  });

  test('should return empty object if values are empty', () => {
    expect(convertSelect({}, 'select_')).toEqual({});
  });
});

describe('ScanConfigCommand tests', () => {
  test('should return single config', async () => {
    const response = createEntityResponse('config', {_id: 'foo'});
    const fakeHttp = createHttp(response);
    const cmd = new ScanConfigCommand(fakeHttp);
    const resp = await cmd.get({id: 'foo'});
    expect(fakeHttp.request).toHaveBeenCalledWith('get', {
      args: {
        cmd: 'get_config',
        config_id: 'foo',
      },
    });
    const {data} = resp;
    expect(data.id).toEqual('foo');
  });

  test('should import a config', async () => {
    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const cmd = new ScanConfigCommand(fakeHttp);
    await cmd.import({xml_file: 'content'});
    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'import_config',
        xml_file: 'content',
      },
    });
  });

  test('should create a config', async () => {
    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const cmd = new ScanConfigCommand(fakeHttp);
    await cmd.create({
      baseScanConfig: 'uuid1',
      name: 'foo',
      comment: 'somecomment',
    });
    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'create_config',
        base: 'uuid1',
        comment: 'somecomment',
        name: 'foo',
        usage_type: 'scan',
      },
    });
  });

  test('should save a config', async () => {
    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const trend: ScanConfigFamilyTrends = {
      'AIX Local Security Checks': SCANCONFIG_TREND_DYNAMIC,
      'Family Foo': SCANCONFIG_TREND_STATIC,
    };
    const select: ScanConfigNvtsSelected = {
      'AIX Local Security Checks': YES_VALUE,
      'Brute force attacks': YES_VALUE,
      'Foo Family': NO_VALUE,
    };
    const scannerPreferenceValues = {
      foo: 'bar',
    };
    const cmd = new ScanConfigCommand(fakeHttp);
    await cmd.save({
      id: 'c1',
      name: 'foo',
      comment: 'somecomment',
      trend,
      select,
      scannerPreferenceValues,
    });
    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'save_config',
        comment: 'somecomment',
        config_id: 'c1',
        name: 'foo',
        'preference:scanner:scanner:scanner:foo': 'bar',
        'select:AIX Local Security Checks': 1,
        'select:Brute force attacks': 1,
        'trend:AIX Local Security Checks': 1,
        'trend:Family Foo': 0,
      },
    });
  });

  test('should save a config with family trend', async () => {
    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const cmd = new ScanConfigCommand(fakeHttp);

    await cmd.save({
      id: 'c1',
      name: 'foo',
      comment: 'somecomment',
      familyTrend: SCANCONFIG_TREND_DYNAMIC,
    });

    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'save_config',
        comment: 'somecomment',
        config_id: 'c1',
        name: 'foo',
        trend: SCANCONFIG_TREND_DYNAMIC,
      },
    });
  });

  test('should save a config with family trend and individual trends', async () => {
    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const cmd = new ScanConfigCommand(fakeHttp);
    const trend: ScanConfigFamilyTrends = {
      family1: SCANCONFIG_TREND_DYNAMIC,
      family2: SCANCONFIG_TREND_STATIC,
    };

    await cmd.save({
      id: 'c1',
      name: 'foo',
      comment: 'somecomment',
      trend,
      familyTrend: SCANCONFIG_TREND_DYNAMIC,
    });

    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'save_config',
        comment: 'somecomment',
        config_id: 'c1',
        name: 'foo',
        'trend:family1': SCANCONFIG_TREND_DYNAMIC,
        'trend:family2': SCANCONFIG_TREND_STATIC,
        trend: SCANCONFIG_TREND_DYNAMIC,
      },
    });
  });

  test('should save an in use config with undefined input objects', async () => {
    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const cmd = new ScanConfigCommand(fakeHttp);
    await cmd.save({
      id: 'c1',
      name: 'foo',
      comment: 'somecomment',
      trend: undefined,
      select: undefined,
      scannerPreferenceValues: undefined,
    });
    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'save_config',
        comment: 'somecomment',
        config_id: 'c1',
        name: 'foo',
      },
    });
  });

  test('should save a config family', async () => {
    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const selected: Record<string, YesNo> = {
      'oid:1': YES_VALUE,
      'oid:2': NO_VALUE,
      'oid:3': YES_VALUE,
    };
    const cmd = new ScanConfigCommand(fakeHttp);
    await cmd.saveScanConfigFamily({
      id: 'c1',
      familyName: 'foo',
      selected,
    });
    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'save_config_family',
        config_id: 'c1',
        family: 'foo',
        'nvt:oid:1': 1,
        'nvt:oid:3': 1,
      },
    });
  });

  test('should save a config nvt and log only its identifiers', async () => {
    const debug = testing.spyOn(
      logger.getLogger('gmp.commands.scanconfigs'),
      'debug',
    );
    onTestFinished(() => {
      debug.mockRestore();
    });

    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const preferenceValues = {
      Foo: {
        id: 1,
        value: 'bar',
        type: 'entry',
      },
      Bar: {
        id: 2,
        value: 'foo',
        type: 'password',
      },
    };
    const cmd = new ScanConfigCommand(fakeHttp);
    await cmd.saveScanConfigNvt({
      id: 'c1',
      oid: '1.2.3',
      timeout: 123,
      preferenceValues,
    });

    expect(debug).toHaveBeenCalledWith('Saving scan config nvt', {
      id: 'c1',
      oid: '1.2.3',
    });
    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'save_config_nvt',
        config_id: 'c1',
        oid: '1.2.3',
        'password:1.2.3:2:password:Bar': 'yes',
        'preference:1.2.3:0:entry:timeout': 123,
        'preference:1.2.3:1:entry:Foo': 'bar',
        'preference:1.2.3:2:password:Bar': 'foo',
        timeout: 1,
      },
    });
  });

  test('should save a config nvt without timeout', async () => {
    const response = createActionResultResponse();
    const fakeHttp = createHttp(response);
    const cmd = new ScanConfigCommand(fakeHttp);

    await cmd.saveScanConfigNvt({
      id: 'c1',
      oid: '1.2.3',
      preferenceValues: undefined,
    });

    expect(fakeHttp.request).toHaveBeenCalledWith('post', {
      data: {
        cmd: 'save_config_nvt',
        config_id: 'c1',
        oid: '1.2.3',
        'preference:1.2.3:0:entry:timeout': '',
        timeout: 0,
      },
    });
  });

  test('should request scan config family data', async () => {
    const response = createResponse({
      get_config_family_response: {
        get_nvts_response: {
          nvt: [
            {
              _oid: 1,
            },
            {
              _oid: 2,
            },
          ],
        },
      },
    });
    const responseAll = createResponse({
      get_config_family_response: {
        get_nvts_response: {
          nvt: [
            {
              _oid: 1,
              cvss_base: 1.1,
              name: 'nvt1',
              timeout: 10,
              default_timeout: 10,
              preference_count: 1,
            },
            {
              _oid: 2,
              cvss_base: 2.2,
              name: 'nvt2',
              preference_count: 2,
            },
            {
              _oid: 3,
              cvss_base: 3.3,
              name: 'nvt3',
              preference_count: 0,
            },
          ],
        },
      },
    });
    const responses = [response, responseAll];
    const fakeHttp = createHttpMany(responses);
    const cmd = new ScanConfigCommand(fakeHttp);
    const resp = await cmd.editScanConfigFamilySettings({
      id: 'foo',
      familyName: 'bar',
    });
    expect(fakeHttp.request).toHaveBeenCalledWith('get', {
      args: {
        cmd: 'edit_config_family',
        config_id: 'foo',
        family: 'bar',
      },
    });
    const {nvts} = resp.data;
    expect(nvts.length).toEqual(3);
    expect(nvts[0].selected).toEqual(YES_VALUE);
    expect(nvts[0].severity).toEqual(1.1);
    expect(nvts[0].timeout).toEqual(10);
    expect(nvts[0].defaultTimeout).toEqual(10);
    expect(nvts[0].preferenceCount).toEqual(1);
    expect(nvts[1].selected).toEqual(YES_VALUE);
    expect(nvts[1].severity).toEqual(2.2);
    expect(nvts[1].timeout).toEqual(undefined);
    expect(nvts[1].defaultTimeout).toEqual(undefined);
    expect(nvts[1].preferenceCount).toEqual(2);
    expect(nvts[2].selected).toEqual(NO_VALUE);
    expect(nvts[2].severity).toEqual(3.3);
    expect(nvts[2].timeout).toEqual(undefined);
    expect(nvts[2].defaultTimeout).toEqual(undefined);
    expect(nvts[2].preferenceCount).toEqual(0);
  });

  test('should request scan config nvt data', async () => {
    const response = createResponse({
      get_config_nvt_response: {
        get_nvts_response: {
          nvt: {
            _oid: '1.2.3',
          },
        },
      },
    });
    const fakeHttp = createHttp(response);
    const cmd = new ScanConfigCommand(fakeHttp);
    const resp = await cmd.editScanConfigNvtSettings({id: 'foo', oid: '1.2.3'});
    expect(fakeHttp.request).toHaveBeenCalledWith('get', {
      args: {
        cmd: 'get_config_nvt',
        config_id: 'foo',
        oid: '1.2.3',
        name: '',
      },
    });
    const {data: nvt} = resp;
    expect(nvt.id).toEqual('1.2.3');
  });
});
