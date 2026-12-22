/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {beforeEach, expect, onTestFinished, test} from '@gsa/testing';
import {vi} from 'vitest';
import CancelToken from 'gmp/cancel';
import PolicyCommand from 'gmp/commands/policy';
import ScanConfigCommand from 'gmp/commands/scan-config';
import {createActionResultResponse, createHttp} from 'gmp/commands/testing';
import Gmp from 'gmp/gmp';
import Http from 'gmp/http/http';
import {CanceledRejection} from 'gmp/http/rejection';
import type * as LogModule from 'gmp/log';
import Settings from 'gmp/settings';
import {createSession, createStorage} from 'gmp/testing';

const {debug} = vi.hoisted(() => ({debug: vi.fn<LogModule.Logger['debug']>()}));

vi.mock('gmp/log', async importOriginal => {
  const actual = await importOriginal<typeof LogModule>();
  const capturedNames = [
    'gmp',
    'gmp.http',
    'gmp.commands.policy',
    'gmp.commands.scanconfigs',
  ];
  const root = new actual.RootLogger();
  const getLogger = root.getLogger.bind(root);
  root.getLogger = name => {
    const logger = getLogger(name);
    return capturedNames.includes(name)
      ? Object.assign(Object.create(logger), {debug})
      : logger;
  };
  return {...actual, default: root};
});

beforeEach(() => {
  debug.mockClear();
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
