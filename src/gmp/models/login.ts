/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type default as Response} from 'gmp/http/response';
import {type Envelope} from 'gmp/http/transform/fast-xml';
import date, {type Date} from 'gmp/models/date';
import {parseInt} from 'gmp/parser';
import {isDefined} from 'gmp/utils/identity';

export interface LoginData extends Envelope {
  duration?: number;
  refresh_token_expiration_time?: number;
}
type LoginElement = Response<LoginData>;

class Login {
  readonly clientAddress?: string;
  readonly gsadVersion?: string;
  readonly locale?: string;
  readonly sessionTimeout?: Date;
  readonly timezone?: string;
  readonly token?: string;
  readonly jwt?: string;

  constructor(elem: LoginElement) {
    const {data = {}} = elem;
    this.clientAddress = data.client_address;
    this.gsadVersion = data.version;
    this.locale = data.i18n;
    this.timezone = data.timezone;
    this.token = data.token;
    this.jwt = data.jwt;

    const duration = parseInt(data.duration);

    const expiration = parseInt(data.refresh_token_expiration_time);
    this.sessionTimeout = isDefined(expiration)
      ? date.unix(expiration)
      : isDefined(duration)
        ? date().add(duration, 'seconds')
        : undefined;
  }

  static fromElement(element: LoginElement) {
    return new Login(element);
  }
}

export default Login;
