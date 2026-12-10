/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type CancelToken from 'gmp/cancel';
import {runWithRefreshLock} from 'gmp/http/refresh-lock';
import {
  CanceledRejection,
  RequestRejection,
  ResponseRejection,
  TimeoutRejection,
} from 'gmp/http/rejection';
import Response, {type Meta} from 'gmp/http/response';
import xmlTransform from 'gmp/http/transform/fast-xml';
import {
  buildServerUrl,
  buildUrlParams,
  createFormData,
  type Data,
  type UrlParams as Params,
  type HttpMethod,
} from 'gmp/http/utils';
import _ from 'gmp/locale';
import logger from 'gmp/log';
import date from 'gmp/models/date';
import Login from 'gmp/models/login';
import type Session from 'gmp/session/session';
import {isDefined} from 'gmp/utils/identity';

export type ErrorHandler = (request: XMLHttpRequest) => void;
type Resolve<TData, TMeta extends Meta> = (
  value: Response<TData, TMeta>,
) => void;
type Reject = (reason?: string | Error) => void;
export type ResponseType = 'arraybuffer' | 'text';

export interface HttpOptions {
  apiServer: string;
  apiProtocol?: string;
  timeout?: number;
}

export interface RequestOptions {
  args?: Params;
  data?: Data;
  url?: string;
  cancelToken?: CancelToken;
  responseType?: ResponseType;
}

const log = logger.getLogger('gmp.http');

class Http {
  readonly url: string;
  readonly timeout?: number;
  readonly apiServer: string;
  readonly apiProtocol?: string;

  private refreshPromise?: Promise<void>;
  private refreshRenewsSession = false;
  private tokenRefreshEnabled = true;
  private errorHandlers: Array<ErrorHandler>;
  private readonly session: Session;

  private static readonly XHR = globalThis.XMLHttpRequest;

  constructor(options: HttpOptions, session: Session) {
    const {timeout, apiServer, apiProtocol} = options;

    this.apiServer = apiServer;
    this.apiProtocol = apiProtocol;

    this.url = buildServerUrl(apiServer, 'gmp', apiProtocol);
    this.timeout = timeout;
    this.session = session;

    this.errorHandlers = [];

    log.debug('Using http options', options);
  }

  getParams() {
    return {
      token: this.session.token,
    };
  }

  request<TSuccessData = string, TSuccessMeta extends Meta = Meta>(
    method: HttpMethod,
    options: RequestOptions,
  ): Promise<Response<TSuccessData, TSuccessMeta>> {
    const jwt = this.session.jwt;
    const token = this.session.token;
    const username = this.session.username;
    const canRefresh =
      isDefined(jwt) &&
      this.tokenRefreshEnabled &&
      (options.url ?? this.url) === this.url;

    return this.sendRequest<TSuccessData, TSuccessMeta>(
      method,
      options,
      canRefresh,
    ).catch(async error => {
      if (
        !canRefresh ||
        !(error instanceof ResponseRejection) ||
        error.status !== 401
      ) {
        throw error;
      }
      if (
        !this.tokenRefreshEnabled ||
        !this.session.isLoggedIn() ||
        this.session.token !== token ||
        this.session.username !== username
      ) {
        throw new CanceledRejection();
      }
      // Background retries must not extend the browser inactivity timeout.
      await this.refreshSession(jwt, false);
      if (
        options.cancelToken?.canceled ||
        !this.tokenRefreshEnabled ||
        !this.session.isLoggedIn() ||
        this.session.token !== token ||
        this.session.username !== username ||
        this.session.sessionTimeout?.isAfter(date()) === false
      ) {
        throw new CanceledRejection(options.cancelToken?.reason);
      }
      return this.sendRequest<TSuccessData, TSuccessMeta>(method, options);
    });
  }

  refreshSession(
    failedJwt = this.session.jwt,
    renewSession = true,
  ): Promise<void> {
    const token = this.session.token;
    const username = this.session.username;
    if (this.refreshPromise) {
      if (renewSession && !this.refreshRenewsSession) {
        return this.refreshPromise.then(() => {
          if (
            !this.tokenRefreshEnabled ||
            !this.session.isLoggedIn() ||
            this.session.token !== token ||
            this.session.username !== username
          ) {
            throw new CanceledRejection();
          }
          // User renewal must extend the deadline after background rotation.
          return this.refreshSession(this.session.jwt, true);
        });
      }
      return this.refreshPromise;
    }
    this.refreshRenewsSession = renewSession;
    const refresh = async () => {
      if (
        !this.tokenRefreshEnabled ||
        !isDefined(failedJwt) ||
        !this.session.isLoggedIn() ||
        this.session.token !== token ||
        this.session.username !== username ||
        this.session.sessionTimeout?.isAfter(date()) === false
      ) {
        throw new CanceledRejection();
      }
      // Another request or tab may have already rotated this token pair.
      if (!renewSession && this.session.jwt !== failedJwt) {
        return;
      }
      const response = await this.sendRequest('POST', {
        url: buildServerUrl(
          this.apiServer,
          `refresh_token?renew=${renewSession ? '1' : '0'}`,
          this.apiProtocol,
        ),
      });
      const login = new Login(xmlTransform.success(response));
      if (!login.jwt || !login.sessionTimeout?.isValid()) {
        throw new Error('Invalid token refresh response');
      }
      if (
        !this.session.isLoggedIn() ||
        this.session.token !== token ||
        this.session.username !== username ||
        this.session.sessionTimeout?.isAfter(date()) === false
      ) {
        throw new CanceledRejection();
      }
      this.session.setJwt(login.jwt);
      this.session.setSessionTimeout(login.sessionTimeout);
    };
    const locks = globalThis.navigator?.locks;
    const operation = locks
      ? locks.request(
          `gsa-refresh:${this.apiProtocol}:${this.apiServer}`,
          refresh,
        )
      : runWithRefreshLock(refresh);
    this.refreshPromise = operation.finally(() => {
      this.refreshPromise = undefined;
      this.refreshRenewsSession = false;
    });
    return this.refreshPromise;
  }

  enableTokenRefresh() {
    this.tokenRefreshEnabled = true;
  }

  async prepareLogout() {
    this.tokenRefreshEnabled = false;
    // Finish any rotation before gsad reads the logout cookies.
    try {
      await this.refreshPromise;
    } catch {
      // Logout must still be attempted if refresh failed.
    }
  }

  private sendRequest<TSuccessData = string, TSuccessMeta extends Meta = Meta>(
    method: HttpMethod,
    {args, data, url = this.url, cancelToken, responseType}: RequestOptions,
    suppressUnauthorized = false,
  ): Promise<Response<TSuccessData, TSuccessMeta>> {
    if (cancelToken?.canceled) {
      return Promise.reject(new CanceledRejection(cancelToken.reason));
    }
    const self = this;
    let formdata: FormData | undefined;

    method = method.toUpperCase() as HttpMethod;
    const {jwt} = this.session;

    if (args) {
      url = `${url}?${buildUrlParams({...this.getParams(), ...args})}`;
    }

    if (data && (method === 'POST' || method === 'PUT')) {
      formdata = createFormData({...this.getParams(), ...data});
    }

    let xhr: XMLHttpRequest;
    const promise = new Promise<Response<TSuccessData, TSuccessMeta>>(
      function (resolve, reject) {
        xhr = new Http.XHR();

        xhr.onloadstart = function () {
          // defer setting the responseType to avoid InvalidStateError with IE 11
          if (isDefined(responseType)) {
            xhr.responseType = responseType;
          }
        };

        xhr.open(method, url, true);

        if (isDefined(jwt)) {
          xhr.setRequestHeader('Authorization', `Bearer ${jwt}`);
        }

        if (isDefined(self.timeout)) {
          xhr.timeout = self.timeout;
        }
        xhr.withCredentials = true; // allow to set Cookies

        xhr.onload = function () {
          if (this.status >= 200 && this.status < 300) {
            self.handleSuccess(resolve, reject, this);
          } else if (this.status === 401 && suppressUnauthorized) {
            reject(new ResponseRejection(this));
          } else {
            self.handleResponseError(reject, this);
          }
        };

        xhr.onerror = function () {
          self.handleRequestError(reject, this);
        };

        xhr.ontimeout = function () {
          self.handleTimeout(reject, {url});
        };

        xhr.onabort = function () {
          log.debug('Canceled http request', method, url);
        };

        if (isDefined(cancelToken)) {
          cancelToken.promise
            .then(reason => {
              xhr.abort();
              reject(new CanceledRejection(reason));
            })
            .catch(error => {
              log.error('Error handling cancel token promise', error);
            });
        }

        xhr.send(formdata);
      },
    );

    return promise;
  }

  handleSuccess<TSuccessData, TSuccessMeta extends Meta>(
    resolve: Resolve<TSuccessData, TSuccessMeta>,
    reject: Reject,
    xhr: XMLHttpRequest,
  ) {
    try {
      const response = new Response<TSuccessData, TSuccessMeta>(xhr.response);
      resolve(response);
    } catch (error) {
      reject(error as Error);
    }
  }

  handleResponseError(reject: Reject, xhr: XMLHttpRequest) {
    try {
      for (const interceptor of this.errorHandlers) {
        try {
          interceptor(xhr);
        } catch (err) {
          log.error('Error in interceptor', err);
        }
      }

      const rejection = new ResponseRejection(xhr);
      reject(rejection);
    } catch (error) {
      log.error('Could not handle response error', error);
      reject(error as Error);
    }
  }

  handleRequestError(reject: Reject, xhr: XMLHttpRequest) {
    const rejection = new RequestRejection(
      xhr,
      _(
        'An error occurred during making the request. Most likely the web ' +
          'server does not respond.',
      ),
    );
    reject(rejection);
  }

  handleTimeout(reject: Reject, options: {url?: string}) {
    const rejection = new TimeoutRejection(
      _('A timeout for the request to url {{- url}} occurred.', {
        url: options.url as string,
      }),
    );
    reject(rejection);
  }

  addErrorHandler(handler: ErrorHandler): () => void {
    this.errorHandlers.push(handler);
    return () =>
      (this.errorHandlers = this.errorHandlers.filter(h => h !== handler));
  }
}

export default Http;
