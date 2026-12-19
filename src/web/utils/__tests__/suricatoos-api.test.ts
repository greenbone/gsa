/* SPDX-FileCopyrightText: 2026 Suricatoos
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
import {act, renderHook} from 'web/testing';
import {
  apiErrorMessage,
  apiRequest,
  isSessionExpired,
  SuricatoosApiError,
  usePolling,
} from 'web/utils/suricatoos-api';

interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
  reject: (e: unknown) => void;
}

const fetchMock = testing.fn<typeof fetch>();

const json = (
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json', ...headers},
  });

const plain = (
  status: number,
  body: string,
  headers: Record<string, string> = {},
) =>
  new Response(body, {
    status,
    headers: {'Content-Type': 'text/plain', ...headers},
  });

// A fetch that never answers, but rejects like the real one on abort.
const hanging = (_url: RequestInfo | URL, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () =>
      reject(new DOMException('The operation was aborted.', 'AbortError')),
    );
  });

// Answers 200 at once, but the body never arrives (until the abort).
const hangingBody = (_url: RequestInfo | URL, init?: RequestInit) =>
  Promise.resolve({
    ok: true,
    status: 200,
    headers: new Headers({'Content-Type': 'application/json'}),
    json: () =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('The operation was aborted.', 'AbortError')),
        );
      }),
  } as unknown as Response);

const requestInit = (call: number): RequestInit =>
  fetchMock.mock.calls[call][1] as RequestInit;

// Settles a promise without an unhandled rejection while timers advance.
const settle = <T>(p: Promise<T>) =>
  p.then(
    value => ({value, error: undefined as unknown}),
    (error: unknown) => ({value: undefined, error}),
  );

const advance = (ms: number) => testing.advanceTimersByTimeAsync(ms);

const deferred = (): Deferred => {
  let resolve: () => void = () => {};
  let reject: (e: unknown) => void = () => {};
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
};

// Echoes the key with its interpolations, like the GSA without a catalog.
const _ = (key: string, options?: Record<string, string | number>) =>
  key.replace(/{{(\w+)}}/g, (_m, name: string) => String(options?.[name]));

beforeEach(() => {
  fetchMock.mockReset();
  testing.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  testing.unstubAllGlobals();
  testing.useRealTimers();
});

describe('apiRequest', () => {
  test('adds the session token to the query of every call', async () => {
    fetchMock.mockImplementation(async () => json(200, {}));

    await apiRequest('/feed-sync/status', 'a b&c');
    await apiRequest('/agents/scan?id=h%201', 'tok', {method: 'POST'});

    expect(fetchMock.mock.calls[0][0]).toBe(
      '/feed-sync/status?token=a%20b%26c',
    );
    expect(fetchMock.mock.calls[1][0]).toBe('/agents/scan?id=h%201&token=tok');
  });

  test.each([
    'https://evil.example/agents/data.json',
    'http://localhost:3000/agents/data.json',
    '//evil.example/x',
    '/\\evil.example/x',
    // protocol-relative even when it points back here: a path only
    `//${window.location.host}/agents/data.json`,
    `/\\${window.location.host}/agents/data.json`,
    '/\t/evil.example/x',
    '/\n/evil.example/x',
    'agents/data.json',
    'javascript:alert(1)',
    '',
  ])(
    'refuses %j before any request: the token stays on this origin',
    async url => {
      const {error} = await settle(apiRequest(url, 'tok'));

      expect(error).toBeInstanceOf(TypeError);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  test('sends the cookie and passes method, headers and body as given', async () => {
    fetchMock.mockImplementation(async () => json(200, {}));

    await apiRequest('/feed-sync/schedule', 'tok', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: '{"enabled":true}',
      timeout: 5000,
      retry: true,
    });
    await apiRequest('/agents/data.json', 'tok', {
      headers: {Accept: 'application/json'},
    });

    const post = requestInit(0);
    expect(Object.keys(post).sort()).toEqual(
      ['body', 'credentials', 'headers', 'method', 'signal'].sort(),
    );
    expect(post.credentials).toBe('same-origin');
    expect(post.method).toBe('POST');
    expect(post.headers).toEqual({'Content-Type': 'application/json'});
    expect(post.body).toBe('{"enabled":true}');
    expect(post.signal).toBeInstanceOf(AbortSignal);

    const get = requestInit(1);
    expect(Object.keys(get).sort()).toEqual(
      ['credentials', 'headers', 'signal'].sort(),
    );
    expect(get.headers).toEqual({Accept: 'application/json'});
  });

  test('resolves the JSON body, and null for a 204', async () => {
    fetchMock.mockResolvedValueOnce(json(200, {providers: [1]}));
    fetchMock.mockResolvedValueOnce(new Response(null, {status: 204}));
    fetchMock.mockResolvedValueOnce(new Response(null, {status: 204}));

    await expect(apiRequest('/a', 't')).resolves.toEqual({providers: [1]});
    await expect(apiRequest('/b', 't', {method: 'DELETE'})).resolves.toBeNull();
    await expect(apiRequest('/c', 't')).resolves.toBeNull();
  });

  test.each([
    [401, 'session-expired'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [409, 'conflict'],
    [422, 'unprocessable'],
    [429, 'rate-limited'],
    [500, 'server'],
    [502, 'server'],
    [503, 'server'],
    [400, 'http'],
  ])('types a %i answer as %s', async (status, kind) => {
    fetchMock.mockResolvedValue(plain(status, 'nope'));

    const {error} = await settle(apiRequest('/x', 't', {method: 'POST'}));

    expect(error).toBeInstanceOf(SuricatoosApiError);
    expect((error as SuricatoosApiError).kind).toBe(kind);
    expect((error as SuricatoosApiError).status).toBe(status);
    expect((error as SuricatoosApiError).detail).toBe('');
  });

  test('keeps the detail or error text of a JSON error answer', async () => {
    fetchMock.mockResolvedValueOnce(json(422, {detail: 'chave presa ao tipo'}));
    fetchMock.mockResolvedValueOnce(json(409, {error: 'cole a chave'}));
    fetchMock.mockResolvedValueOnce(plain(400, 'tenant obrigatório'));
    fetchMock.mockResolvedValueOnce(json(400, {detail: [{msg: 'x'}]}));

    const details: string[] = [];
    for (let i = 0; i < 4; i++) {
      const {error} = await settle(apiRequest('/x', 't', {method: 'POST'}));
      details.push((error as SuricatoosApiError).detail);
    }

    expect(details).toEqual(['chave presa ao tipo', 'cole a chave', '', '']);
  });

  test('reads Retry-After in seconds or as an HTTP date', async () => {
    testing.useFakeTimers({now: new Date('2026-10-11T12:00:00Z')});
    fetchMock.mockResolvedValueOnce(plain(429, '', {'Retry-After': '7'}));
    fetchMock.mockResolvedValueOnce(
      plain(503, '', {'Retry-After': 'Sun, 11 Oct 2026 12:00:30 GMT'}),
    );

    const first = await settle(apiRequest('/x', 't', {method: 'POST'}));
    const second = await settle(apiRequest('/x', 't', {method: 'POST'}));

    expect((first.error as SuricatoosApiError).retryAfter).toBe(7);
    expect((second.error as SuricatoosApiError).retryAfter).toBe(30);
  });

  test('a failed fetch is a network error', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const {error} = await settle(apiRequest('/x', 't', {method: 'POST'}));

    expect((error as SuricatoosApiError).kind).toBe('network');
    expect((error as SuricatoosApiError).status).toBe(0);
  });

  test('a 2xx to a GET that is not JSON is an invalid response', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html></html>', {
        status: 200,
        headers: {'Content-Type': 'text/html'},
      }),
    );

    const {error} = await settle(apiRequest('/x', 't'));

    expect((error as SuricatoosApiError).kind).toBe('invalid-response');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['POST', '<html>ok</html>'],
    ['PUT', 'ok'],
    ['DELETE', ''],
    ['post', ''],
  ])(
    'a 2xx to a %s whose body is not JSON is a success: the action happened',
    async (method, body) => {
      fetchMock.mockResolvedValue(
        new Response(body, {
          status: 202,
          headers: {'Content-Type': 'text/html'},
        }),
      );

      await expect(apiRequest('/x', 't', {method})).resolves.toBeNull();
    },
  );

  test('leaves no timer behind', async () => {
    testing.useFakeTimers();
    fetchMock.mockResolvedValue(json(200, {}));

    await apiRequest('/x', 't');

    expect(testing.getTimerCount()).toBe(0);
  });

  test('gives up after 30 s by default, aborting the fetch', async () => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(hanging);

    const result = settle(apiRequest('/x', 't', {method: 'POST'}));
    await advance(29999);
    expect(requestInit(0).signal?.aborted).toBe(false);
    await advance(1);

    expect(requestInit(0).signal?.aborted).toBe(true);
    expect(((await result).error as SuricatoosApiError).kind).toBe('timeout');
  });

  test('takes the deadline of the call', async () => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(hanging);

    const result = settle(apiRequest('/x', 't', {timeout: 120000}));
    await advance(119999);
    expect(requestInit(0).signal?.aborted).toBe(false);
    await advance(1);

    expect(((await result).error as SuricatoosApiError).kind).toBe('timeout');
    // A timeout already took the whole deadline: not retried.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('an external signal aborts the call', async () => {
    fetchMock.mockImplementation(hanging);
    const controller = new AbortController();

    const result = settle(apiRequest('/x', 't', {signal: controller.signal}));
    controller.abort();

    expect(((await result).error as SuricatoosApiError).kind).toBe('aborted');
    expect(requestInit(0).signal?.aborted).toBe(true);
  });

  test('an already aborted signal sends nothing', async () => {
    const controller = new AbortController();
    controller.abort();

    const {error} = await settle(
      apiRequest('/x', 't', {signal: controller.signal}),
    );

    expect((error as SuricatoosApiError).kind).toBe('aborted');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('a GET whose body never arrives times out', async () => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(hangingBody);

    const result = settle(apiRequest('/x', 't'));
    await advance(30000);

    expect(((await result).error as SuricatoosApiError).kind).toBe('timeout');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('a POST answered 2xx whose body never arrives still succeeded', async () => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(hangingBody);

    const result = settle(apiRequest('/x', 't', {method: 'POST'}));
    await advance(30000);

    expect(await result).toEqual({value: null, error: undefined});
  });

  test('the caller aborting during the body of a POST is an abort', async () => {
    fetchMock.mockImplementation(hangingBody);
    const controller = new AbortController();

    const result = settle(
      apiRequest('/x', 't', {method: 'POST', signal: controller.signal}),
    );
    await new Promise(resolve => setTimeout(resolve, 0));
    controller.abort();

    expect(((await result).error as SuricatoosApiError).kind).toBe('aborted');
  });
});

describe('apiRequest retries', () => {
  test.each<[string, () => Promise<Response> | Response, string | undefined]>([
    ['a 5xx', () => plain(502, ''), undefined],
    ['a 500 in plain text', () => plain(500, 'erro interno'), undefined],
    ['a 429', () => plain(429, ''), undefined],
    [
      'no answer',
      () => Promise.reject(new TypeError('Failed to fetch')),
      undefined,
    ],
    ['a 5xx, method in lowercase', () => plain(502, ''), 'get'],
  ])(
    'retries a GET once after %s, with a short backoff',
    async (_name, fail, method) => {
      testing.useFakeTimers();
      fetchMock.mockImplementationOnce(async () => fail());
      fetchMock.mockResolvedValueOnce(json(200, {ok: 1}));

      const result = settle(apiRequest('/x', 't', {method}));
      await advance(999);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await advance(1);

      expect((await result).value).toEqual({ok: 1});
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][0]).toBe('/x?token=t');
    },
  );

  test.each<[string, () => Response]>([
    [
      'a 5xx that explains itself in JSON',
      () => json(502, {error: 'o provedor respondeu HTTP 401'}),
    ],
    ['a 500 with a JSON detail', () => json(500, {detail: 'falhou'})],
    ['a 503 without Retry-After (nginx limit_req)', () => plain(503, '')],
  ])('does not retry %s', async (_name, fail) => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(async () => fail());

    const result = settle(apiRequest('/x', 't'));
    await advance(10000);

    expect((await result).error).toBeInstanceOf(SuricatoosApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('retries a 503 that asks for a short wait, after it', async () => {
    testing.useFakeTimers();
    fetchMock.mockResolvedValueOnce(plain(503, '', {'Retry-After': '2'}));
    fetchMock.mockResolvedValueOnce(json(200, {}));

    const result = settle(apiRequest('/x', 't'));
    await advance(1999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await advance(1);

    await result;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('never retries sooner than the backoff, whatever Retry-After says', async () => {
    testing.useFakeTimers();
    fetchMock.mockResolvedValueOnce(plain(429, '', {'Retry-After': '0'}));
    fetchMock.mockResolvedValueOnce(json(200, {}));

    const result = settle(apiRequest('/x', 't'));
    await advance(999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await advance(1);

    await result;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('waits a Retry-After of exactly 5 s, not one of 6 s', async () => {
    testing.useFakeTimers();
    fetchMock.mockResolvedValueOnce(plain(429, '', {'Retry-After': '5'}));
    fetchMock.mockResolvedValueOnce(json(200, {}));

    const five = settle(apiRequest('/x', 't'));
    await advance(4999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await advance(1);
    await five;
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(plain(429, '', {'Retry-After': '6'}));
    const six = settle(apiRequest('/x', 't'));
    await advance(10000);
    expect(((await six).error as SuricatoosApiError).retryAfter).toBe(6);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('makes at most 2 attempts', async () => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(async () => plain(502, ''));

    const result = settle(apiRequest('/x', 't'));
    await advance(60000);

    expect(((await result).error as SuricatoosApiError).status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('waits the Retry-After of the server before retrying', async () => {
    testing.useFakeTimers();
    fetchMock.mockResolvedValueOnce(plain(429, '', {'Retry-After': '3'}));
    fetchMock.mockResolvedValueOnce(json(200, {}));

    const result = settle(apiRequest('/x', 't'));
    await advance(2999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await advance(1);

    await result;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('does not retry when Retry-After asks for more than a short wait', async () => {
    testing.useFakeTimers();
    fetchMock.mockResolvedValue(plain(429, '', {'Retry-After': '60'}));

    const result = settle(apiRequest('/x', 't'));
    await advance(10000);

    const error = (await result).error as SuricatoosApiError;
    expect(error.kind).toBe('rate-limited');
    expect(error.retryAfter).toBe(60);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test.each([401, 403, 404, 409, 422, 400])(
    'does not retry a %i',
    async status => {
      testing.useFakeTimers();
      fetchMock.mockImplementation(async () => plain(status, ''));

      const result = settle(apiRequest('/x', 't'));
      await advance(10000);

      expect(((await result).error as SuricatoosApiError).status).toBe(status);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  test.each(['POST', 'PUT', 'DELETE'])('never retries a %s', async method => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(async () => plain(502, ''));

    const result = settle(apiRequest('/x', 't', {method, retry: true}));
    await advance(10000);

    expect(((await result).error as SuricatoosApiError).status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('does not retry a GET marked retry: false', async () => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(async () => plain(502, ''));

    const result = settle(apiRequest('/x', 't', {retry: false}));
    await advance(10000);

    expect(((await result).error as SuricatoosApiError).status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('an abort during the backoff ends the call', async () => {
    testing.useFakeTimers();
    fetchMock.mockImplementation(async () => plain(502, ''));
    const controller = new AbortController();

    let settled = false;
    const result = settle(
      apiRequest('/x', 't', {signal: controller.signal}),
    ).finally(() => (settled = true));
    await advance(500);
    controller.abort();
    // At once: not when the backoff would have ended.
    await advance(0);
    expect(settled).toBe(true);
    await advance(10000);

    expect(((await result).error as SuricatoosApiError).kind).toBe('aborted');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('apiErrorMessage', () => {
  const texts = {sessionExpired: 'session here', forbidden: 'forbidden here'};

  test.each<[string, unknown, string]>([
    ['anything else', new Error('boom'), 'Could not reach the server.'],
    [
      'no answer',
      new SuricatoosApiError('network'),
      'Could not reach the server.',
    ],
    [
      'an invalid answer',
      new SuricatoosApiError('invalid-response', 200),
      'Could not reach the server.',
    ],
    ['a timeout', new SuricatoosApiError('timeout'), 'Request timed out'],
    [
      'a 401',
      new SuricatoosApiError('session-expired', 401, 'x'),
      'Session expired. Sign in again.',
    ],
    [
      'a 403',
      new SuricatoosApiError('forbidden', 403, 'x'),
      'No permission for this action.',
    ],
    [
      'a 404, even with a detail',
      new SuricatoosApiError('not-found', 404, 'x'),
      'Not found. Reload the page.',
    ],
    [
      'a 500, even with a detail',
      new SuricatoosApiError('server', 500, 'x'),
      'Internal server error.',
    ],
    [
      'a 422 with a detail',
      new SuricatoosApiError('unprocessable', 422, 'chave presa ao tipo'),
      'chave presa ao tipo',
    ],
    [
      'a 502 with a detail',
      new SuricatoosApiError('server', 502, 'o provedor respondeu HTTP 401'),
      'o provedor respondeu HTTP 401',
    ],
    [
      'a 503',
      new SuricatoosApiError('server', 503),
      'The server is busy or limiting requests (503). Wait a minute and try again.',
    ],
    [
      'a 429',
      new SuricatoosApiError('rate-limited', 429, '', 3),
      'The server is busy or limiting requests (429). Wait a minute and try again.',
    ],
    [
      'a 409 without a detail',
      new SuricatoosApiError('conflict', 409),
      'The server answered with an error (409).',
    ],
    ['an aborted call', new SuricatoosApiError('aborted'), ''],
  ])('describes %s', (_name, error, message) => {
    expect(apiErrorMessage(_, error)).toBe(message);
  });

  test('takes the texts of the page for 401 and 403', () => {
    expect(
      apiErrorMessage(_, new SuricatoosApiError('session-expired', 401), texts),
    ).toBe('session here');
    expect(
      apiErrorMessage(_, new SuricatoosApiError('forbidden', 403), texts),
    ).toBe('forbidden here');
    expect(
      apiErrorMessage(_, new SuricatoosApiError('server', 500), texts),
    ).toBe('Internal server error.');
  });

  test('isSessionExpired', () => {
    expect(
      isSessionExpired(new SuricatoosApiError('session-expired', 401)),
    ).toBe(true);
    expect(isSessionExpired(new SuricatoosApiError('forbidden', 403))).toBe(
      false,
    );
    expect(isSessionExpired(new Error('HTTP 401'))).toBe(false);
  });
});

describe('usePolling', () => {
  let hidden = false;

  const setHidden = (value: boolean) =>
    act(() => {
      hidden = value;
      document.dispatchEvent(new Event('visibilitychange'));
    });

  const flush = (ms = 0) =>
    act(async () => {
      await advance(ms);
    });

  // A poll that stays in flight until the test settles it.
  const controlledPoll = () => {
    const calls: Array<{signal: AbortSignal; done: Deferred}> = [];
    const poll = testing.fn((signal: AbortSignal) => {
      const done = deferred();
      calls.push({signal, done});
      return done.promise;
    });
    return {poll, calls};
  };

  beforeEach(() => {
    testing.useFakeTimers();
    hidden = false;
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => hidden,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(document, 'hidden');
  });

  test('polls at once, then every interval, one poll at a time', async () => {
    const {poll, calls} = controlledPoll();

    renderHook(() => usePolling(poll, 1000));
    expect(poll).toHaveBeenCalledTimes(1);

    // Still in flight: no second poll on top of it.
    await flush(5000);
    expect(poll).toHaveBeenCalledTimes(1);

    await act(async () => calls[0].done.resolve());
    await flush(999);
    expect(poll).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('keeps the error of a poll until a poll succeeds', async () => {
    const poll = testing.fn<(signal: AbortSignal) => Promise<void>>();
    poll.mockRejectedValueOnce(new SuricatoosApiError('server', 502));
    poll.mockResolvedValue(undefined);

    const {result} = renderHook(() => usePolling(poll, 1000));
    await flush();
    expect(result.current.error?.status).toBe(502);

    await flush(1000);
    expect(poll).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBeNull();
  });

  test('stops for good on a 401 and keeps it to show', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockRejectedValue(new SuricatoosApiError('session-expired', 401));

    const {result} = renderHook(() => usePolling(poll, 1000));
    await flush();
    expect(result.current.error?.kind).toBe('session-expired');

    await flush(60000);
    await act(() => result.current.refresh());
    await setHidden(true);
    await setHidden(false);
    await flush(60000);

    expect(poll).toHaveBeenCalledTimes(1);
    expect(result.current.error?.kind).toBe('session-expired');
  });

  test('stops on the errors of stopOn too', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockRejectedValue(new SuricatoosApiError('forbidden', 403));

    const {result} = renderHook(() =>
      usePolling(poll, 1000, {stopOn: e => e.status === 403}),
    );
    await flush(60000);

    expect(poll).toHaveBeenCalledTimes(1);
    expect(result.current.error?.status).toBe(403);
  });

  test('keeps polling after other errors', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockRejectedValue(new SuricatoosApiError('forbidden', 403));

    renderHook(() => usePolling(poll, 1000));
    await flush(3000);

    expect(poll).toHaveBeenCalledTimes(4);
  });

  test('a poll that throws something else is a failed call, and is logged', async () => {
    const logged = testing.spyOn(console, 'error').mockImplementation(() => {});
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockRejectedValue(new Error('bug'));

    const {result} = renderHook(() => usePolling(poll, 1000));
    await flush();

    expect(result.current.error?.kind).toBe('network');
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  test('pauses while the tab is hidden and resumes when it shows', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockResolvedValue(undefined);

    renderHook(() => usePolling(poll, 1000));
    await flush();
    expect(poll).toHaveBeenCalledTimes(1);

    await setHidden(true);
    await flush(10000);
    expect(poll).toHaveBeenCalledTimes(1);

    // The next poll is long overdue: it runs as soon as the tab shows.
    await setHidden(false);
    await flush();
    expect(poll).toHaveBeenCalledTimes(2);
    await flush(1000);
    expect(poll).toHaveBeenCalledTimes(3);
  });

  test('the tab shown again during a poll adds no poll on top of it', async () => {
    const {poll, calls} = controlledPoll();

    renderHook(() => usePolling(poll, 1000));
    await setHidden(true);
    await setHidden(false);
    expect(poll).toHaveBeenCalledTimes(1);

    await act(async () => calls[0].done.resolve());
    await flush(999);
    expect(poll).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('a refresh asked while hidden, during a poll, runs as soon as the tab shows', async () => {
    const {poll, calls} = controlledPoll();

    const {result} = renderHook(() => usePolling(poll, 60000));
    await setHidden(true);
    await act(() => result.current.refresh());
    // The poll in flight started before the refresh: it does not answer it.
    await act(async () => calls[0].done.resolve());
    await flush(1000);
    expect(poll).toHaveBeenCalledTimes(1);

    await setHidden(false);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('a poll that ends while the tab is hidden schedules nothing', async () => {
    const {poll, calls} = controlledPoll();

    renderHook(() => usePolling(poll, 1000));
    await setHidden(true);
    await act(async () => calls[0].done.resolve());
    await flush(10000);
    expect(poll).toHaveBeenCalledTimes(1);

    await setHidden(false);
    await flush();
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('back before the next poll is due, it waits for the rest of the interval', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockResolvedValue(undefined);

    renderHook(() => usePolling(poll, 1000));
    await flush(200);
    await setHidden(true);
    await flush(300);
    await setHidden(false);
    await flush();
    expect(poll).toHaveBeenCalledTimes(1);

    await flush(499);
    expect(poll).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('mounted in a hidden tab, it polls only when the tab shows', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockResolvedValue(undefined);
    hidden = true;

    renderHook(() => usePolling(poll, 1000));
    await flush(10000);
    expect(poll).not.toHaveBeenCalled();

    await setHidden(false);
    await flush();
    expect(poll).toHaveBeenCalledTimes(1);
  });

  test('unmount aborts the poll in flight and schedules nothing', async () => {
    const {poll, calls} = controlledPoll();

    const {unmount} = renderHook(() => usePolling(poll, 1000));
    unmount();

    expect(calls[0].signal.aborted).toBe(true);
    await act(async () =>
      calls[0].done.reject(new SuricatoosApiError('aborted')),
    );
    await flush(10000);
    expect(poll).toHaveBeenCalledTimes(1);
  });

  test('unmount clears the timer of the next poll', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockResolvedValue(undefined);

    const {unmount} = renderHook(() => usePolling(poll, 1000));
    await flush(500);
    unmount();
    await flush(10000);

    expect(poll).toHaveBeenCalledTimes(1);
  });

  test('Retry-After postpones the next poll', async () => {
    const poll = testing.fn<(signal: AbortSignal) => Promise<void>>();
    poll.mockRejectedValueOnce(
      new SuricatoosApiError('rate-limited', 429, '', 5),
    );
    poll.mockResolvedValue(undefined);

    renderHook(() => usePolling(poll, 1000));
    await flush(4999);
    expect(poll).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('a Retry-After shorter than the interval keeps the interval', async () => {
    const poll = testing.fn<(signal: AbortSignal) => Promise<void>>();
    poll.mockRejectedValueOnce(
      new SuricatoosApiError('rate-limited', 429, '', 0),
    );
    poll.mockResolvedValue(undefined);

    renderHook(() => usePolling(poll, 1000));
    await flush(999);
    expect(poll).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('a huge Retry-After postpones the next poll by 5 min at most', async () => {
    const poll = testing.fn<(signal: AbortSignal) => Promise<void>>();
    // 10^10 s: as a setTimeout delay it would overflow and fire at once.
    poll.mockRejectedValueOnce(
      new SuricatoosApiError('rate-limited', 429, '', 1e10),
    );
    poll.mockResolvedValue(undefined);

    renderHook(() => usePolling(poll, 1000));
    await flush(299999);
    expect(poll).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('refresh during a poll runs one more right after it', async () => {
    const {poll, calls} = controlledPoll();

    const {result} = renderHook(() => usePolling(poll, 1000));
    let first = false;
    let second = false;
    void result.current.refresh().then(() => (first = true));
    void result.current.refresh().then(() => (second = true));
    expect(poll).toHaveBeenCalledTimes(1);

    await act(async () => calls[0].done.resolve());
    expect(poll).toHaveBeenCalledTimes(2);
    expect(first || second).toBe(false);

    await act(async () => calls[1].done.resolve());
    expect(first && second).toBe(true);
    // The schedule restarts from the end of that poll.
    await flush(999);
    expect(poll).toHaveBeenCalledTimes(2);
    await flush(1);
    expect(poll).toHaveBeenCalledTimes(3);
  });

  test('refresh while hidden polls as soon as the tab shows', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockResolvedValue(undefined);

    const {result} = renderHook(() => usePolling(poll, 60000));
    await flush();
    await setHidden(true);
    await act(() => result.current.refresh());
    expect(poll).toHaveBeenCalledTimes(1);

    await setHidden(false);
    await flush();
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('a 401 reported by the page stops the polling and the poll in flight', async () => {
    const {poll, calls} = controlledPoll();

    const {result} = renderHook(() => usePolling(poll, 1000));
    act(() =>
      result.current.setError(new SuricatoosApiError('session-expired', 401)),
    );
    expect(calls[0].signal.aborted).toBe(true);

    // The aborted poll does not clear the 401.
    await act(async () => calls[0].done.resolve());
    await flush(60000);
    expect(poll).toHaveBeenCalledTimes(1);
    expect(result.current.error?.status).toBe(401);
  });

  test('setError shows the error of another call; null clears it', async () => {
    const poll = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockResolvedValue(undefined);

    const {result} = renderHook(() => usePolling(poll, 1000));
    await flush();
    act(() => result.current.setError(new SuricatoosApiError('conflict', 409)));
    expect(result.current.error?.status).toBe(409);
    act(() => result.current.setError(null));
    expect(result.current.error).toBeNull();

    act(() => result.current.setError(new SuricatoosApiError('aborted')));
    expect(result.current.error).toBeNull();
    await flush(1000);
    expect(poll).toHaveBeenCalledTimes(2);
  });

  test('uses the latest poll function', async () => {
    const first = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockResolvedValue(undefined);
    const second = testing
      .fn<(signal: AbortSignal) => Promise<void>>()
      .mockResolvedValue(undefined);

    const {rerender} = renderHook(
      ({poll}: {poll: (signal: AbortSignal) => Promise<void>}) =>
        usePolling(poll, 1000),
      {initialProps: {poll: first}},
    );
    await flush();
    rerender({poll: second});
    await flush(1000);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
