/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {beforeEach, expect, onTestFinished, test} from '@gsa/testing';
import {vi} from 'vitest';
import CancelToken from 'gmp/cancel';
import PolicyCommand from 'gmp/commands/policy';
import PortListCommand from 'gmp/commands/port-list';
import ReportCommand from 'gmp/commands/report';
import ReportConfigCommand from 'gmp/commands/report-config';
import ReportFormatCommand from 'gmp/commands/report-format';
import ScanConfigCommand from 'gmp/commands/scan-config';
import ScannerCommand from 'gmp/commands/scanner';
import {
  createActionResultResponse,
  createHttp,
  createHttpError,
} from 'gmp/commands/testing';
import Gmp from 'gmp/gmp';
import Http from 'gmp/http/http';
import {CanceledRejection, ResponseRejection} from 'gmp/http/rejection';
import logger, {type Logger} from 'gmp/log';
import {OPENVAS_SCANNER_TYPE} from 'gmp/models/scanner';
import Settings from 'gmp/settings';
import {createSession, createStorage} from 'gmp/testing';

const debug = vi.fn<Logger['debug']>();
const error = vi.fn<(...args: unknown[]) => void>();

beforeEach(() => {
  debug.mockClear();
  error.mockClear();
  const previousLevel = logger.level;
  logger.setDefaultLevel('debug');
  vi.stubGlobal('console', {
    ...console,
    debug: (_category: string, _style: string, ...args: unknown[]) =>
      debug(...args),
    error: (_category: string, _style: string, ...args: unknown[]) =>
      error(...args),
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
    logger.setDefaultLevel(previousLevel);
  });
});

test('does not log settings when starting GSA with guest credentials', () => {
  const settings = new Settings(createStorage(), {
    apiProtocol: 'https',
    apiServer: 'example.com',
    guestUsername: 'guest',
    guestPassword: 'test-guest-password',
    logLevel: 'debug',
  });

  new Gmp({settings, session: createSession()});

  expect(debug).not.toHaveBeenCalled();
});

test('logs the method without the request URL when canceling a request', async () => {
  const originalXHR = Reflect.get(Http, 'XHR');
  const xhr = {
    open: vi.fn<XMLHttpRequest['open']>(),
    send: vi.fn<XMLHttpRequest['send']>(),
    onabort: () => {},
    abort() {
      this.onabort();
    },
  };
  Object.defineProperty(Http, 'XHR', {
    value: function () {
      return xhr;
    },
  });
  onTestFinished(() => {
    Object.defineProperty(Http, 'XHR', {value: originalXHR});
  });

  const http = new Http(
    {apiProtocol: 'https', apiServer: 'example.com'},
    createSession({token: 'test-session-token'}),
  );
  const {token, cancel} = CancelToken.source();
  const request = http.request('get', {
    args: {cmd: 'get_tasks'},
    cancelToken: token,
  });

  cancel('test cancellation');

  await expect(request).rejects.toBeInstanceOf(CanceledRejection);
  expect(xhr.open).toHaveBeenCalledWith(
    'GET',
    'https://example.com/gmp?token=test-session-token&cmd=get_tasks',
    true,
  );
  expect(debug.mock.calls).toStrictEqual([['Canceled http request', 'GET']]);
});

test.each([
  [ScanConfigCommand, 'scan config'],
  [PolicyCommand, 'policy'],
] as const)(
  'logs only operation metadata for %s saves and imports',
  async (Command, name) => {
    const http = createHttp(createActionResultResponse());
    const command = new Command(http);
    const xml = '<config />';

    await command.save({
      id: 'config-id',
      name: 'config',
      scannerPreferenceValues: {foo: 'test-preference-value'},
    });
    await command.import({xml_file: xml});

    expect(debug.mock.calls).toStrictEqual([
      [`Saving ${name}`, {id: 'config-id'}],
      [`Importing ${name}`],
    ]);
    expect(http.request).toHaveBeenNthCalledWith(1, 'post', {
      data: expect.objectContaining({
        config_id: 'config-id',
        'preference:scanner:scanner:scanner:foo': 'test-preference-value',
      }),
    });
    expect(http.request).toHaveBeenNthCalledWith(2, 'post', {
      data: {cmd: 'import_config', xml_file: xml},
    });
  },
);

test('logs only HTTP status on a failed logout', async () => {
  const failure = new ResponseRejection(
    {
      status: 500,
      responseURL: 'https://example.com/logout?token=test-token',
      response: 'test-secret-response',
    } as XMLHttpRequest,
    'test-secret-message',
  );
  const settings = new Settings(createStorage(), {
    apiProtocol: 'https',
    apiServer: 'example.com',
  });
  const session = createSession({token: 'test-token'});
  const gmp = new Gmp({settings, session, http: createHttpError(failure)});

  await gmp.doLogout();

  expect(error.mock.calls).toStrictEqual([['Error on logout', {status: 500}]]);
  expect(session.logout).toHaveBeenCalledOnce();
});

test('omits imported documents from report and port list logs', async () => {
  const http = createHttp(createActionResultResponse());
  const xml = '<report />';
  const file = new File([xml], 'test-report.xml');

  await new ReportFormatCommand(http).import({xmlFile: xml});
  await new ReportCommand(http).import({task_id: 'task-id', xml_file: file});
  await new PortListCommand(http).import({xmlFile: file});

  expect(debug.mock.calls).toStrictEqual([
    ['Importing report format'],
    ['Importing report'],
    ['Importing port list'],
  ]);
  for (const [index, upload] of [xml, file, file].entries()) {
    expect(http.request).toHaveBeenNthCalledWith(index + 1, 'post', {
      data: expect.objectContaining({xml_file: upload}),
    });
  }
});

test('omits report configuration parameters and scanner data from logs', async () => {
  const http = createHttp(createActionResultResponse());
  const reportConfig = new ReportConfigCommand(http);
  const params = {secret: 'test-config-value'};
  const scanner = new ScannerCommand(http);
  const caCertificate = new File(['test-certificate'], 'ca.pem');
  const scannerConfig = {
    name: 'scanner',
    host: 'scanner.example.com',
    caCertificate,
    type: OPENVAS_SCANNER_TYPE,
  };

  await reportConfig.create({
    name: 'config',
    reportFormatId: 'format-id',
    params,
  });
  await reportConfig.save({id: 'config-id', name: 'config', params});
  await scanner.create(scannerConfig);
  await scanner.save({id: 'scanner-id', ...scannerConfig});
  await scanner.modifyAgentControlConfig({
    id: 'scanner-id',
    excludedPaths: ['/private'],
  });
  await new ReportFormatCommand(http).save({
    id: 'format-id',
    name: 'format',
    summary: 'test summary',
    active: true,
  });

  expect(debug.mock.calls).toStrictEqual([
    ['Creating new report config'],
    ['Saving report config', {id: 'config-id'}],
    ['Creating new scanner'],
    ['Saving scanner', {id: 'scanner-id'}],
    ['Modifying scanner agent control config', {id: 'scanner-id'}],
    ['Saving report format', {id: 'format-id'}],
  ]);
  const payloads = [
    {'param:secret': params.secret},
    {'param:secret': params.secret},
    {ca_pub: caCertificate},
    {ca_pub: caCertificate},
    {'excluded_paths:0': '/private'},
    {summary: 'test summary'},
  ];
  for (const [index, data] of payloads.entries()) {
    expect(http.request).toHaveBeenNthCalledWith(index + 1, 'post', {
      data: expect.objectContaining(data),
    });
  }
});
