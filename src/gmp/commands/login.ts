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
  constructor(http: Http) {
    super(http);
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
            // Suricatoos: the product name of the UI, in every language.
            rej.setMessage(
              _(
                'The Suricatoos Vulnerability Manager service is not ' +
                  'responding. This could be due to system maintenance. ' +
                  'Please try again later, check the system status, or ' +
                  'contact your system administrator.',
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
