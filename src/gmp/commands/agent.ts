/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import EntityCommand from 'gmp/commands/entity';
import type Http from 'gmp/http/http';
import {type Data} from 'gmp/http/utils';
import logger from 'gmp/log';
import Agent, {type AgentElement} from 'gmp/models/agent';
import {type Element} from 'gmp/models/model';
import {parseYesNo, YES_VALUE} from 'gmp/parser';
import {isDefined} from 'gmp/utils/identity';

export interface AgentModifyParams {
  agentsIds: string[];
  authorized?: boolean;
  updateToLatest?: boolean;
  comment?: string;
  excludedPaths?: string[];
  intervalInSeconds?: number;
}

export interface AgentSupportBundleParams {
  id: string;
  encryption?: boolean;
  anonymized?: boolean;
}

const log = logger.getLogger('gmp.commands.agent');

class AgentCommand extends EntityCommand<Agent, AgentElement> {
  constructor(http: Http) {
    super(http, 'agent', Agent);
  }

  async delete({id}: {id: string}) {
    log.debug('Deleting agent', {id});
    await this.httpPostWithTransform({
      cmd: 'delete_agent',
      'agent_ids:': id,
    });
  }

  async save({
    agentsIds,
    authorized,
    updateToLatest,
    comment,
    excludedPaths,
    intervalInSeconds,
  }: AgentModifyParams) {
    const data: Data = {
      cmd: 'modify_agent',
      'agent_ids:': agentsIds,
      authorized: parseYesNo(authorized),
      update_to_latest: isDefined(updateToLatest)
        ? parseYesNo(updateToLatest)
        : undefined,
      comment,
      interval_in_seconds: intervalInSeconds,
    };

    if (isDefined(excludedPaths)) {
      data.set_excluded_paths = YES_VALUE;
      excludedPaths.forEach((path, index) => {
        // gvmd decodes backslash pairs in GMP path items.
        data[`excluded_paths:${index}`] = path.replaceAll('\\', '\\\\');
      });
    }

    log.debug('Final data being sent to modify_agents:', data);

    await this.action(data);
  }

  async downloadSupportBundle({
    id,
    encryption = true,
    anonymized = false,
  }: AgentSupportBundleParams) {
    return await this.httpRequestWithRejectionTransform<ArrayBuffer>('get', {
      args: {
        cmd: 'get_agent_support_bundle',
        agent_uuid: id,
        encryption: parseYesNo(encryption),
        anonymized: parseYesNo(anonymized),
      },
      responseType: 'arraybuffer',
    });
  }

  getElementFromRoot(root: Element): AgentElement {
    // @ts-expect-error
    return root.get_agent.get_agents_response.agent;
  }
}

export default AgentCommand;
