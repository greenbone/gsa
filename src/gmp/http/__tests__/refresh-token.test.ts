/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  testing,
} from '@gsa/testing';
import {type Mock} from 'vitest';
import CancelToken from 'gmp/cancel';
import Http from 'gmp/http/http';
import {CanceledRejection, ResponseRejection} from 'gmp/http/rejection';
import date from 'gmp/models/date';
import DefaultSession from 'gmp/session/default-session';
import {createSession, createStorage} from 'gmp/testing';

type MockXHR = Omit<
  XMLHttpRequest,
  'open' | 'send' | 'setRequestHeader' | 'abort'
> & {
  open: Mock;
  send: Mock;
  setRequestHeader: Mock;
  abort: Mock;
};

const options = {apiServer: 'example.com', apiProtocol: 'https:'};
const expiration = Math.floor(Date.now() / 1000) + 900;
const envelope = `<envelope><jwt>new-jwt</jwt><refresh_token_expiration_time>${expiration - 300}</refresh_token_expiration_time></envelope>`;
const renewalEnvelope = `<envelope><jwt>renewed-jwt</jwt><refresh_token_expiration_time>${expiration}</refresh_token_expiration_time></envelope>`;
const originalXHR = globalThis.XMLHttpRequest;
let requests: MockXHR[];

const respond = (index: number, status: number, response = '') => {
  const xhr = requests[index];
  Object.assign(xhr, {status, response});
  xhr.onload?.call(xhr, {} as ProgressEvent<XMLHttpRequestEventTarget>);
};
const waitForRequests = (count: number) =>
  testing.waitFor(
    () => {
      expect(requests).toHaveLength(count);
    },
    {interval: 1},
  );
const newSession = () =>
  createSession({
    jwt: 'old-jwt',
    token: 'session',
    username: 'user',
    sessionTimeout: date.unix(expiration - 300),
  });

beforeEach(() => {
  requests = [];
  // Match the XMLHttpRequest injection used by the existing HTTP tests.
  // @ts-expect-error private test seam
  Http.XHR = testing.fn().mockImplementation(function () {
    const xhr = {
      open: testing.fn(),
      send: testing.fn(),
      setRequestHeader: testing.fn(),
      abort: testing.fn(),
    } as unknown as MockXHR;
    requests.push(xhr);
    return xhr;
  });
  testing.stubGlobal('navigator', {
    locks: {
      request: (_name: string, callback: () => Promise<void>) => callback(),
    },
  });
});
afterEach(() => {
  // @ts-expect-error private test seam
  Http.XHR = originalXHR;
  testing.unstubAllGlobals();
});

describe('Refresh token requests', () => {
  test.each(['missing', 'denied'])(
    'refreshes once per tab when IndexedDB is %s',
    async availability => {
      testing.stubGlobal('navigator', {});
      const open = testing.fn(() => {
        throw new DOMException('IndexedDB access denied', 'SecurityError');
      });
      testing.stubGlobal(
        'indexedDB',
        availability === 'denied' ? {open} : undefined,
      );
      const session = newSession();
      const http = new Http(options, session);

      const first = http.refreshSession();
      const second = http.refreshSession();
      await waitForRequests(1);
      respond(0, 200, renewalEnvelope);

      await Promise.all([first, second]);
      expect(requests).toHaveLength(1);
      expect(session.jwt).toBe('renewed-jwt');
    },
  );

  test('does not retry a background request after its idle deadline passes during refresh', async () => {
    const session = newSession();
    const http = new Http(options, session);
    const result = http.request('GET', {}).catch(error => error);
    respond(0, 401);
    await waitForRequests(2);
    session.sessionTimeout = date().subtract(1, 'second');
    respond(1, 200, envelope);
    expect(await result).toBeInstanceOf(CanceledRejection);
    expect(requests).toHaveLength(2);
    expect(session.setSessionTimeout).not.toHaveBeenCalled();
  });

  test('renews after an automatic refresh reuses another tab token pair', async () => {
    let release!: () => void;
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });
    const lock = testing.fn(
      async (_name: string, callback: () => Promise<unknown>) => {
        await gate;
        return callback();
      },
    );
    testing.stubGlobal('navigator', {locks: {request: lock}});
    const session = newSession();
    const http = new Http(options, session);
    const background = http.request('GET', {});
    respond(0, 401);
    await testing.waitFor(() => expect(lock).toHaveBeenCalledTimes(1));
    const renewal = http.refreshSession();
    session.setJwt('other-tab-jwt');
    release();
    await waitForRequests(3);
    const refreshIndex = requests.findIndex(xhr =>
      xhr.open.mock.calls[0][1].endsWith('/refresh_token?renew=1'),
    );
    const retryIndex = refreshIndex === 1 ? 2 : 1;
    respond(refreshIndex, 200, renewalEnvelope);
    respond(retryIndex, 200, 'result');
    await Promise.all([background, renewal]);
    expect(session.sessionTimeout?.unix()).toBe(expiration);
    expect(session.setSessionTimeout).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(3);
  });

  test.each([200, 500])(
    'preserves the inactivity deadline when a background request retries with HTTP %s',
    async status => {
      const session = newSession();
      const timeout = session.sessionTimeout;
      const http = new Http(options, session);
      const result = http
        .request('GET', {args: {cmd: 'get_tasks'}})
        .catch(error => error);
      respond(0, 401);
      await waitForRequests(2);
      respond(1, 200, envelope);
      await waitForRequests(3);
      respond(2, status, 'result');
      await result;
      expect(session.jwt).toBe('new-jwt');
      expect(session.sessionTimeout?.unix()).toBe(timeout?.unix());
      expect(session.setSessionTimeout).toHaveBeenCalledTimes(1);
    },
  );

  test('extends the inactivity deadline for explicit renewal', async () => {
    const session = newSession();
    const http = new Http(options, session);
    const result = http.refreshSession();
    expect(requests[0].open).toHaveBeenCalledWith(
      'POST',
      'https://example.com/refresh_token?renew=1',
      true,
    );
    respond(0, 200, renewalEnvelope);
    await result;
    expect(session.sessionTimeout?.unix()).toBe(expiration);
    expect(session.setSessionTimeout).toHaveBeenCalledTimes(1);
  });

  test('allows user activity to renew while a background refresh is in flight', async () => {
    const session = newSession();
    const http = new Http(options, session);
    const background = http.request('GET', {});
    respond(0, 401);
    await waitForRequests(2);
    const renewal = http.refreshSession();
    expect(requests).toHaveLength(2);
    respond(1, 200, envelope);
    await waitForRequests(4);
    const renewalIndex = requests.findIndex(xhr =>
      xhr.open.mock.calls[0][1].endsWith('?renew=1'),
    );
    const retryIndex = renewalIndex === 2 ? 3 : 2;
    respond(renewalIndex, 200, renewalEnvelope);
    respond(retryIndex, 200, 'result');
    await Promise.all([background, renewal]);
    expect(requests).toHaveLength(4);
    expect(session.sessionTimeout?.unix()).toBe(expiration);
    expect(session.setSessionTimeout).toHaveBeenCalledTimes(2);
  });

  test.each([401, 503])(
    'does not extend the inactivity deadline when refresh fails with HTTP %s',
    async status => {
      const session = newSession();
      const timeout = session.sessionTimeout;
      const http = new Http(options, session);
      const result = http.refreshSession().catch(error => error);
      respond(0, status);
      expect((await result).status).toBe(status);
      expect(session.sessionTimeout).toBe(timeout);
      expect(session.setSessionTimeout).not.toHaveBeenCalled();
    },
  );

  test('does not refresh an access token after the inactivity deadline', async () => {
    const session = newSession();
    session.sessionTimeout = date().subtract(1, 'second');
    const http = new Http(options, session);
    const result = http.request('GET', {}).catch(error => error);
    respond(0, 401);
    expect(await result).toBeInstanceOf(CanceledRejection);
    expect(requests).toHaveLength(1);
    expect(session.jwt).toBe('old-jwt');
  });

  test('does not revive an expired deadline when a user renewal finishes late', async () => {
    const session = newSession();
    const http = new Http(options, session);
    const result = http.refreshSession().catch(error => error);
    session.sessionTimeout = date().subtract(1, 'second');
    respond(0, 200, envelope);
    expect(await result).toBeInstanceOf(CanceledRejection);
    expect(session.setSessionTimeout).not.toHaveBeenCalled();
  });

  test('refreshes once before retrying concurrent and late unauthorized requests', async () => {
    const session = newSession();
    const http = new Http(options, session);
    const handler = testing.fn();
    http.addErrorHandler(handler);
    const first = http.request('GET', {args: {cmd: 'get_tasks'}});
    const second = http.request('GET', {args: {cmd: 'get_targets'}});
    const late = http.request('GET', {args: {cmd: 'get_results'}});
    respond(0, 401);
    respond(1, 401);
    await waitForRequests(4);
    expect(requests[3].open).toHaveBeenCalledWith(
      'POST',
      'https://example.com/refresh_token?renew=0',
      true,
    );
    expect(requests[3].withCredentials).toBe(true);
    expect(requests[3].send).toHaveBeenCalledWith(undefined);
    expect(handler).not.toHaveBeenCalled();
    respond(3, 200, envelope);
    await waitForRequests(6);
    respond(2, 401);
    await waitForRequests(7);
    for (let i = 4; i < 7; i++) {
      expect(requests[i].setRequestHeader).toHaveBeenCalledWith(
        'Authorization',
        'Bearer new-jwt',
      );
      respond(i, 200, 'result');
    }
    expect((await Promise.all([first, second, late])).map(r => r.data)).toEqual(
      ['result', 'result', 'result'],
    );
    expect(session.jwt).toBe('new-jwt');
    expect(session.sessionTimeout?.unix()).toBe(expiration - 300);
  });

  test('retries POST data and binary response options without changing the command', async () => {
    const http = new Http(options, newSession());
    const result = http.request('POST', {
      data: {cmd: 'create_target', name: 'target'},
      responseType: 'arraybuffer',
    });
    respond(0, 401);
    await waitForRequests(2);
    respond(1, 200, envelope);
    await waitForRequests(3);
    expect(requests[2].open).toHaveBeenCalledWith(
      'POST',
      'https://example.com/gmp',
      true,
    );
    const form = testing.mocked(requests[2].send).mock.calls[0][0] as FormData;
    expect(form.get('cmd')).toBe('create_target');
    expect(form.get('name')).toBe('target');
    requests[2].onloadstart?.call(
      requests[2],
      {} as ProgressEvent<XMLHttpRequestEventTarget>,
    );
    expect(requests[2].responseType).toBe('arraybuffer');
    respond(2, 200);
    await result;
  });

  test('does not refresh or retry a second unauthorized response', async () => {
    const http = new Http(options, newSession());
    const handler = testing.fn();
    http.addErrorHandler(handler);
    const result = http.request('GET', {}).catch(error => error);
    respond(0, 401);
    await waitForRequests(2);
    respond(1, 200, envelope);
    await waitForRequests(3);
    respond(2, 401);
    expect(await result).toBeInstanceOf(ResponseRejection);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(3);
  });

  test.each([401, 503])(
    'propagates a refresh HTTP %s without retrying the command',
    async status => {
      const session = newSession();
      const http = new Http(options, session);
      const handler = testing.fn();
      http.addErrorHandler(handler);
      const result = http.request('GET', {}).catch(error => error);
      respond(0, 401);
      await waitForRequests(2);
      respond(1, status);
      const error = await result;
      expect(error.status).toBe(status);
      expect(requests).toHaveLength(2);
      expect(handler).toHaveBeenCalledTimes(1);
      expect(session.jwt).toBe('old-jwt');
    },
  );

  test('rejects malformed refresh metadata without updating the session', async () => {
    const session = newSession();
    const http = new Http(options, session);
    const result = http.request('GET', {}).catch(error => error);
    respond(0, 401);
    await waitForRequests(2);
    respond(1, 200, '<envelope><duration>900</duration></envelope>');
    expect(await result).toBeInstanceOf(Error);
    expect(session.jwt).toBe('old-jwt');
    expect(requests).toHaveLength(2);
  });

  test('does not refresh password sessions or failed login requests', async () => {
    const http = new Http(options, createSession({token: 'native'}));
    const native = http.request('GET', {}).catch(error => error);
    respond(0, 401);
    expect((await native).status).toBe(401);
    const jwtHttp = new Http(options, newSession());
    const login = jwtHttp
      .request('POST', {url: 'https://example.com/login'})
      .catch(error => error);
    respond(1, 401);
    expect((await login).status).toBe(401);
    expect(requests).toHaveLength(2);
  });

  test('does not retry a command canceled during rotation', async () => {
    const cancel = CancelToken.source();
    const http = new Http(options, newSession());
    const result = http
      .request('GET', {cancelToken: cancel.token})
      .catch(error => error);
    respond(0, 401);
    await waitForRequests(2);
    cancel.cancel('cancel');
    respond(1, 200, envelope);
    expect(await result).toBeInstanceOf(CanceledRejection);
    expect(requests).toHaveLength(2);
  });

  test('waits for rotation before logout and prevents waiting commands from retrying', async () => {
    const session = newSession();
    const http = new Http(options, session);
    const result = http.request('GET', {}).catch(error => error);
    respond(0, 401);
    await waitForRequests(2);
    const prepared = testing.fn();
    const logout = http.prepareLogout().then(prepared);
    await Promise.resolve();
    expect(prepared).not.toHaveBeenCalled();
    respond(1, 200, envelope);
    await logout;
    expect(session.jwt).toBe('new-jwt');
    expect(await result).toBeInstanceOf(CanceledRejection);
    expect(requests).toHaveLength(2);
  });

  test('does not restore a logged-out session when rotation finishes', async () => {
    const storage = createStorage({
      jwt: 'old-jwt',
      token: 'session',
      username: 'user',
      sessionTimeout: date().add(15, 'minutes').toISOString(),
    });
    const session = new DefaultSession(storage);
    const http = new Http(options, session);
    const result = http.request('GET', {}).catch(error => error);
    respond(0, 401);
    await waitForRequests(2);
    session.logout();
    respond(1, 200, envelope);
    expect(await result).toBeInstanceOf(CanceledRejection);
    expect(session.jwt).toBeUndefined();
    expect(storage.getItem('jwt')).toBeNull();
  });

  test('serializes rotations across tabs and reuses the JWT stored by the first tab', async () => {
    let pending = Promise.resolve();
    const lock = testing.fn((_name: string, callback: () => Promise<void>) => {
      const result = pending.then(callback);
      pending = result.catch(() => {});
      return result;
    });
    testing.stubGlobal('navigator', {locks: {request: lock}});
    const storage = createStorage({
      jwt: 'old-jwt',
      token: 'session',
      username: 'user',
      sessionTimeout: date().add(15, 'minutes').toISOString(),
    });
    const first = new Http(options, new DefaultSession(storage));
    const second = new Http(options, new DefaultSession(storage));
    const one = first.request('GET', {});
    const two = second.request('GET', {});
    respond(0, 401);
    respond(1, 401);
    await waitForRequests(3);
    respond(2, 200, envelope);
    await waitForRequests(5);
    respond(3, 200);
    respond(4, 200);
    await Promise.all([one, two]);
    expect(lock).toHaveBeenCalledTimes(2);
    expect(requests).toHaveLength(5);
    expect(storage.getItem('jwt')).toBe('new-jwt');
  });
});
