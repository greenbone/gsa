/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type DEFAULT_FILTER_SETTINGS} from 'gmp/commands/user';

export type FilterName = keyof typeof FILTER_NAME_TO_ENTITY_TYPE;

export const FILTER_NAME_TO_ENTITY_TYPE = {
  agentGroupsFilter: 'agentgroup',
  agentInstallersFilter: 'agentinstaller',
  agentsFilter: 'agent',
  alertsFilter: 'alert',
  auditsFilter: 'audit',
  auditReportsFilter: 'auditreport',
  certBundFilter: 'certbund',
  configsFilter: 'scanconfig',
  cpeFilter: 'cpe',
  credentialsFilter: 'credential',
  cveFilter: 'cve',
  dfnCertFilter: 'dfncert',
  filtersFilter: 'filter',
  groupsFilter: 'group',
  hostsFilter: 'host',
  notesFilter: 'note',
  nvtFilter: 'nvt',
  operatingSystemsFilter: 'operatingsystem',
  overridesFilter: 'override',
  permissionsFilter: 'permission',
  policiesFilter: 'policy',
  portListsFilter: 'portlist',
  reportConfigsFilter: 'reportconfig',
  reportFormatsFilter: 'reportformat',
  reportsFilter: 'report',
  resultsFilter: 'result',
  rolesFilter: 'role',
  scannersFilter: 'scanner',
  schedulesFilter: 'schedule',
  tagsFilter: 'tag',
  targetsFilter: 'target',
  tasksFilter: 'task',
  ticketsFilter: 'ticket',
  tlsCertificatesFilter: 'tlscertificate',
  usersFilter: 'user',
  vulnerabilitiesFilter: 'vulnerability',
} as const satisfies Record<string, keyof typeof DEFAULT_FILTER_SETTINGS>;

export const FILTER_NAMES = Object.keys(
  FILTER_NAME_TO_ENTITY_TYPE,
) as FilterName[];
