/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import EntitiesCommand from 'gmp/commands/entities';
import {type HttpCommandPostParams} from 'gmp/commands/http';
import type Http from 'gmp/http/http';
import Response from 'gmp/http/response';
import Scanner, {SCAN_CLUSTER_OPENVASD_SCANNER_TYPE} from 'gmp/models/scanner';

class ScannersCommand extends EntitiesCommand<Scanner> {
  constructor(http: Http) {
    super(http, 'scanner', Scanner);
  }

  getEntitiesResponse(root) {
    return root.get_scanners.get_scanners_response;
  }

  async delete(entities: Scanner[], extraParams?: HttpCommandPostParams) {
    const deletable = entities.filter(
      scanner => scanner.scannerType !== SCAN_CLUSTER_OPENVASD_SCANNER_TYPE,
    );
    if (deletable.length === 0) {
      return new Response<Scanner[]>([]);
    }
    return super.delete(deletable, extraParams);
  }
}

export default ScannersCommand;
