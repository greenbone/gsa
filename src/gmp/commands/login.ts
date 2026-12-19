/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import HttpCommand from 'gmp/commands/http';
import type Http from 'gmp/http/http';
import {ResponseRejection} from 'gmp/http/rejection';
import {buildServerUrl} from 'gmp/http/utils';
import _ from 'gmp/locale';
import Login from 'gmp/models/login';

class LoginCommand extends HttpCommand {
  private readonly vendorTitle?: string;

  constructor(http: Http, vendorTitle?: string) {
    super(http);
    this.vendorTitle = vendorTitle;
  }

  async login(username: string, password: string) {
    try {
      const response = await this.httpPostWithTransform(
        {
          login: username,
          password,
        },
        {
          url: buildServerUrl(
            this.http.apiServer,
            'login',
            this.http.apiProtocol,
          ),
        },
      );
      return new Login(response);
    } catch (rej) {
      if (rej instanceof ResponseRejection) {
        switch (rej.status) {
          case 401:
            rej.setMessage(_('Bad login information'));
            break;
          case 404:
            // likely the config is wrong for the server address
            rej.setMessage(_('Could not connect to server'));
            break;
          case 500:
            rej.setMessage(_('GMP error during authentication'));
            break;
          case 503:
            // the product name comes from the vendorTitle setting, as in the
            // rest of the UI; OPENVAS is the name when it is not set.
            rej.setMessage(
              _(
                'The {{product}} service is not responding. ' +
                  'This could be due to system maintenance. ' +
                  'Please try again later, check the system status, or ' +
                  'contact your system administrator.',
                {product: this.vendorTitle ?? 'OPENVAS'},
              ),
            );
            break;
          default:
            break;
        }
      }
      throw rej;
    }
  }
}

export default LoginCommand;
