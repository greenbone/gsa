/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/* Suricatoos: the one HTTP client of the pages this patch adds to the GSA
 * (feed update, AI providers, endpoint agents, agent activation) for the APIs
 * that nginx puts behind the gsad session gate — /feed-sync/,
 * /ai-providers/api/, /agents/* and /agent/provision/* — plus the polling hook
 * of those pages. */

import {useCallback, useEffect, useRef, useState} from 'react';
import {type TranslateFunc} from 'web/hooks/useTranslation';

export type ApiErrorKind =
  | 'session-expired' // 401: the session gate refused the session
  | 'forbidden' // 403
  | 'not-found' // 404
  | 'conflict' // 409
  | 'unprocessable' // 422
  | 'rate-limited' // 429
  | 'server' // 5xx (nginx answers its own rate limit with 503)
  | 'http' // any other non-2xx status
  | 'network' // no answer at all
  | 'timeout' // no answer within the deadline of the call
  | 'invalid-response' // a 2xx to a GET whose body is not JSON
  | 'aborted'; // the signal of the caller aborted the call

export interface ApiRequestInit extends RequestInit {
  // Deadline of each attempt, in ms. Never less than the proxy_read_timeout of
  // the nginx location the call goes through (compose/nginx/default.conf), so
  // the client never gives up on an answer nginx would still deliver.
  timeout?: number;
  // Retries are for GET only, and on by default there; false for a GET that
  // is not idempotent. POST, PUT and DELETE are never retried.
  retry?: boolean;
}

// What the operator must do after a 401 or a 403 depends on the page.
export interface ApiErrorTexts {
  sessionExpired?: string;
  forbidden?: string;
}

export interface PollingOptions {
  // Errors that also stop the polling for good (a 401 always does).
  stopOn?: (error: SuricatoosApiError) => boolean;
}

export interface Polling {
  // Last error: of a poll, or reported by the page with setError. A
  // successful poll clears it.
  error: SuricatoosApiError | null;
  // Reports the error of another call of the page (null clears). A 401 (or a
  // stopOn error) stops the polling here too.
  setError: (error: unknown) => void;
  // Polls now, or right after the poll in flight. Resolves when it is done
  // (never rejects). While the tab is hidden it only marks the poll as due.
  refresh: () => Promise<void>;
}

interface PollControl {
  refresh: () => Promise<void>;
  halt: () => void;
}

export const DEFAULT_TIMEOUT = 30000;

// At most 2 attempts: the request and, for a GET, one retry.
const MAX_ATTEMPTS = 2;
// Short backoff before the retry, doubled per attempt.
const RETRY_DELAY = 1000;
// A Retry-After longer than this is not waited for inside a call: the call
// fails at once and the poller waits it out before the next poll.
const MAX_RETRY_AFTER = 5000;
// The most a Retry-After postpones the next poll (past ~24.8 days setTimeout
// overflows and fires at once, in a loop).
const MAX_POLL_DELAY = 300000;

export class SuricatoosApiError extends Error {
  readonly kind: ApiErrorKind;
  // HTTP status; 0 when there was no answer.
  readonly status: number;
  // The `detail` or `error` text of a JSON error answer ('' when none).
  readonly detail: string;
  // Seconds asked by Retry-After, when the answer had it.
  readonly retryAfter?: number;

  constructor(
    kind: ApiErrorKind,
    status = 0,
    detail = '',
    retryAfter?: number,
  ) {
    super(status > 0 ? 'HTTP ' + String(status) : kind);
    this.name = 'SuricatoosApiError';
    this.kind = kind;
    this.status = status;
    this.detail = detail;
    this.retryAfter = retryAfter;
  }
}

const kindOf = (status: number): ApiErrorKind => {
  switch (status) {
    case 401:
      return 'session-expired';
    case 403:
      return 'forbidden';
    case 404:
      return 'not-found';
    case 409:
      return 'conflict';
    case 422:
      return 'unprocessable';
    case 429:
      return 'rate-limited';
  }
  return status >= 500 ? 'server' : 'http';
};

// The session token goes on every call. nginx validates the session by
// subrequest to the gsad, which requires the cookie AND the token (its CSRF
// defense) and answers 401 for a missing or forged session: the cookie alone
// does not pass. It is the same token the GSA puts on every /gmp call.
const tokenUrl = (url: string, token: string): string =>
  url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token);

// So the token never leaves this origin, only a path of this site is taken:
// "/" not followed by "/" or "\" (both make it protocol-relative), which must
// also resolve to this origin (the URL parser drops tabs and newlines, so
// "/\t/host" is "//host").
const isSameOriginPath = (url: string): boolean => {
  if (!/^\/(?![/\\])/.test(url)) {
    return false;
  }
  try {
    return new URL(url, document.baseURI).origin === window.location.origin;
  } catch {
    return false;
  }
};

// The control-plane explains 400/409/422/502 with {"error": "..."} and other
// services may use {"detail": "..."}. Plain-text answers and the HTML error
// pages of nginx carry nothing to show: those keep the fixed messages.
const readDetail = async (r: Response): Promise<string> => {
  if (!(r.headers.get('content-type') ?? '').includes('application/json')) {
    return '';
  }
  try {
    const body = (await r.json()) as {detail?: unknown; error?: unknown} | null;
    for (const text of [body?.detail, body?.error]) {
      if (typeof text === 'string' && text !== '') {
        return text;
      }
    }
  } catch {
    // not JSON after all
  }
  return '';
};

// Retry-After is either seconds or an HTTP date.
const parseRetryAfter = (value: string | null): number | undefined => {
  if (value === null) {
    return undefined;
  }
  const text = value.trim();
  if (/^\d+$/.test(text)) {
    return Number(text);
  }
  const at = Date.parse(text);
  return isNaN(at)
    ? undefined
    : Math.max(0, Math.ceil((at - Date.now()) / 1000));
};

const pause = (ms: number, signal?: AbortSignal | null): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new SuricatoosApiError('aborted'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new SuricatoosApiError('aborted'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, {once: true});
  });

const attempt = async <T>(
  url: string,
  init: RequestInit,
  isGet: boolean,
  timeout: number,
  outer?: AbortSignal | null,
): Promise<T | null> => {
  if (outer?.aborted) {
    throw new SuricatoosApiError('aborted');
  }
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  outer?.addEventListener('abort', onAbort, {once: true});
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);
  // An abort (the deadline or the caller) rejects the fetch or the body read.
  const abortError = () => {
    if (timedOut) {
      return new SuricatoosApiError('timeout');
    }
    return outer?.aborted ? new SuricatoosApiError('aborted') : undefined;
  };
  try {
    let r: Response;
    try {
      r = await fetch(url, {...init, signal: controller.signal});
    } catch {
      throw abortError() ?? new SuricatoosApiError('network');
    }
    if (!r.ok) {
      throw new SuricatoosApiError(
        kindOf(r.status),
        r.status,
        await readDetail(r),
        parseRetryAfter(r.headers.get('Retry-After')),
      );
    }
    if (r.status === 204) {
      return null;
    }
    try {
      return (await r.json()) as T;
    } catch {
      const failure = abortError();
      if (failure?.kind === 'aborted') {
        throw failure;
      }
      if (!isGet) {
        // A 2xx to POST/PUT/DELETE: the action happened, only its answer is
        // not JSON (or is empty).
        return null;
      }
      throw failure ?? new SuricatoosApiError('invalid-response', r.status);
    }
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onAbort);
  }
};

// How long to wait before the next attempt, or undefined to give up now. Only
// failures that may pass by themselves are retried: no answer, a 429 and a
// 5xx that does not explain itself. Not retried: a timeout (it already took
// the whole deadline), a 5xx with a JSON detail/error (the server decided)
// and a 503 without Retry-After (the nginx rate limit: asking again only
// spends the budget).
const retryDelay = (
  e: SuricatoosApiError,
  attempts: number,
): number | undefined => {
  const transient =
    e.kind === 'network' ||
    e.kind === 'rate-limited' ||
    (e.kind === 'server' &&
      e.detail === '' &&
      (e.status !== 503 || e.retryAfter !== undefined));
  if (!transient) {
    return undefined;
  }
  const backoff = RETRY_DELAY * 2 ** (attempts - 1);
  if (e.retryAfter === undefined) {
    return backoff;
  }
  const asked = e.retryAfter * 1000;
  return asked > MAX_RETRY_AFTER ? undefined : Math.max(backoff, asked);
};

/**
 * Calls a Suricatoos API of the UI: `url` is the path (with any query) as
 * nginx serves it — a path of this origin, anything else is refused before
 * any request — and the session token is added to the query of every call.
 * Sends the cookie (same-origin) and passes method, headers and body as given.
 *
 * Resolves with the JSON body: null for a 204, and for a 2xx to POST, PUT or
 * DELETE whose body is not JSON. Rejects with a SuricatoosApiError: by HTTP
 * status, or network, timeout, invalid-response (a GET) and aborted (by the
 * `signal` of the caller, for instance on unmount).
 */
export const apiRequest = async <T = unknown>(
  url: string,
  token: string,
  init: ApiRequestInit = {},
): Promise<T | null> => {
  if (!isSameOriginPath(url)) {
    throw new TypeError('apiRequest: not a path of this origin: ' + url);
  }
  const {timeout = DEFAULT_TIMEOUT, retry, signal, ...rest} = init;
  const request: RequestInit = {credentials: 'same-origin', ...rest};
  const target = tokenUrl(url, token);
  const isGet = (rest.method ?? 'GET').toUpperCase() === 'GET';
  const maxAttempts = isGet && retry !== false ? MAX_ATTEMPTS : 1;
  for (let attempts = 1; ; attempts++) {
    try {
      return await attempt<T>(target, request, isGet, timeout, signal);
    } catch (e) {
      const error = e as SuricatoosApiError;
      const wait =
        attempts < maxAttempts ? retryDelay(error, attempts) : undefined;
      if (wait === undefined) {
        throw error;
      }
      await pause(wait, signal);
    }
  }
};

// Anything that did not come from apiRequest is a bug in the calling code:
// logged, and shown as a failed call.
export const toApiError = (e: unknown): SuricatoosApiError => {
  if (e instanceof SuricatoosApiError) {
    return e;
  }
  console.error('Suricatoos API: unexpected error', e);
  return new SuricatoosApiError('network');
};

export const isSessionExpired = (e: unknown): boolean =>
  e instanceof SuricatoosApiError && e.kind === 'session-expired';

/**
 * The message for the operator, the same on every page for the same failure.
 * 401 and 403 take the text of the page (`texts`). 404 and 500 have fixed
 * texts; for any other status the `detail`/`error` of the server wins when it
 * sent one. An aborted call has no message.
 */
export const apiErrorMessage = (
  _: TranslateFunc,
  e: unknown,
  texts: ApiErrorTexts = {},
): string => {
  if (!(e instanceof SuricatoosApiError)) {
    return _('Could not reach the server.');
  }
  switch (e.kind) {
    case 'aborted':
      return '';
    case 'network':
    case 'invalid-response':
      return _('Could not reach the server.');
    case 'timeout':
      return _('Request timed out');
    case 'session-expired':
      return texts.sessionExpired ?? _('Session expired. Sign in again.');
    case 'forbidden':
      return texts.forbidden ?? _('No permission for this action.');
    case 'not-found':
      return _('Not found. Reload the page.');
  }
  if (e.status === 500) {
    return _('Internal server error.');
  }
  if (e.detail !== '') {
    return e.detail;
  }
  if (e.status === 429 || e.status === 503) {
    // nginx rate-limits these APIs (limit_req answers 503 by default).
    return _(
      'The server is busy or limiting requests ({{status}}). Wait a minute and try again.',
      {status: String(e.status)},
    );
  }
  return _('The server answered with an error ({{status}}).', {
    status: String(e.status),
  });
};

/**
 * Polls `poll` every `intervalMs` ms:
 * - one poll at a time: the next one is scheduled when the previous one ends;
 * - none while the tab is hidden (document.hidden): on visibilitychange it
 *   resumes, at once if the next poll is already due;
 * - stopped for good by a 401 (or a `stopOn` error): asking again does not
 *   bring the session back. The error stays in `error` for the page to show;
 * - a Retry-After of the server postpones the next poll (by 5 min at most);
 * - on unmount, the timer is cleared and the poll in flight aborted.
 *
 * `poll` gets the AbortSignal of its call and must reject on failure (a
 * SuricatoosApiError from apiRequest). The latest `poll` is always used, so
 * the poller does not restart when it changes.
 */
export const usePolling = (
  poll: (signal: AbortSignal) => Promise<unknown>,
  intervalMs: number,
  options: PollingOptions = {},
): Polling => {
  const [error, setErrorState] = useState<SuricatoosApiError | null>(null);
  const pollRef = useRef(poll);
  const stopOnRef = useRef(options.stopOn);
  // Once set, this poller sends nothing else until unmount.
  const stoppedRef = useRef(false);
  const controlRef = useRef<PollControl | null>(null);

  useEffect(() => {
    pollRef.current = poll;
    stopOnRef.current = options.stopOn;
  });

  const setError = useCallback((e: unknown) => {
    if (e === null || e === undefined) {
      setErrorState(null);
      return;
    }
    const err = toApiError(e);
    if (err.kind === 'aborted') {
      return;
    }
    setErrorState(err);
    if (err.kind === 'session-expired' || stopOnRef.current?.(err) === true) {
      stoppedRef.current = true;
      controlRef.current?.halt();
    }
  }, []);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let running: Promise<void> | undefined;
    let queued: Promise<void> | undefined;
    // When the next poll is due (Date.now() clock).
    let dueAt = 0;
    // A refresh asked while the tab was hidden: poll as soon as it shows.
    let wanted = false;

    const live = () => !disposed && !stoppedRef.current;

    const clearTimer = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
    };

    const runOnce = async () => {
      const own = new AbortController();
      controller = own;
      let wait = intervalMs;
      try {
        await pollRef.current(own.signal);
        if (!own.signal.aborted) {
          setErrorState(null);
        }
      } catch (e) {
        if (!own.signal.aborted) {
          const err = toApiError(e);
          setError(err);
          if (err.retryAfter !== undefined) {
            wait = Math.max(
              wait,
              Math.min(err.retryAfter * 1000, MAX_POLL_DELAY),
            );
          }
        }
      }
      if (controller === own) {
        controller = undefined;
      }
      dueAt = wanted ? 0 : Date.now() + wait;
    };

    // Called only with no poll in flight: when one ends, or when the tab shows.
    const schedule = () => {
      clearTimer();
      if (!live() || document.hidden) {
        return;
      }
      timer = setTimeout(
        () => {
          timer = undefined;
          void start();
        },
        Math.max(0, dueAt - Date.now()),
      );
    };

    const start = (): Promise<void> => {
      if (!live()) {
        return Promise.resolve();
      }
      if (running !== undefined) {
        // No overlap: one more poll right after the one in flight, shared by
        // every caller in the meantime.
        if (queued === undefined) {
          queued = running.then(() => {
            queued = undefined;
            return start();
          });
        }
        return queued;
      }
      clearTimer();
      wanted = false;
      running = runOnce().finally(() => {
        running = undefined;
        schedule();
      });
      return running;
    };

    const refresh = (): Promise<void> => {
      if (!live()) {
        return Promise.resolve();
      }
      if (document.hidden) {
        wanted = true;
        dueAt = 0;
        return Promise.resolve();
      }
      return start();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        // Paused: the poll in flight, if any, ends and schedules nothing.
        clearTimer();
      } else if (running === undefined) {
        if (dueAt <= Date.now()) {
          void start();
        } else {
          schedule();
        }
      }
    };

    const control: PollControl = {
      refresh,
      halt: () => {
        clearTimer();
        controller?.abort();
      },
    };
    controlRef.current = control;
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (document.hidden) {
      dueAt = 0;
    } else {
      void start();
    }

    return () => {
      disposed = true;
      clearTimer();
      controller?.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (controlRef.current === control) {
        controlRef.current = null;
      }
    };
  }, [intervalMs, setError]);

  const refresh = useCallback(
    () => controlRef.current?.refresh() ?? Promise.resolve(),
    [],
  );

  return {error, setError, refresh};
};
