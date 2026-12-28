/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type Page} from 'e2e/fixtures';
import {
  choose,
  commandIs,
  editRow,
  expect,
  fulfillXml,
  interceptSettings,
  saveRow,
  xml,
} from 'e2e/user-settings/settings-helpers';
import {randomUUID} from 'node:crypto';

interface Option {
  '@_id': string;
  name: string;
  type?: string;
  usage_type?: string;
}

export const entityDefaults = [
  ['Default Alert', 'alert', 'f9f5a546-8018-48d0-bef5-5ad4926ea899'],
  [
    'Default ESXi Credential',
    'credential',
    '83545bcf-0c49-4b4c-abbf-63baf82cc2a7',
    'up',
  ],
  [
    'Default OpenVAS Scan Config',
    'config',
    'fe7ea321-e3e3-4cc6-9952-da836aae83ce',
  ],
  [
    'Default OpenVAS Scanner',
    'scanner',
    'f7d0f6ed-6f9e-45dc-8bd9-05cced84e80d',
    '2',
  ],
  ['Default Port List', 'port_list', 'd74a9ee8-7d35-4879-9485-ab23f1bd45bc'],
  [
    'Default SMB Credential',
    'credential',
    'a25c0cfe-f977-417b-b1da-47da370c03e8',
    'up',
  ],
  [
    'Default SNMP Credential',
    'credential',
    '024550b8-868e-4b3c-98bf-99bb732f6a0d',
    'snmp',
  ],
  [
    'Default SSH Credential',
    'credential',
    '6fc56b72-c1cf-451c-a4c4-3a9dc784c3bd',
    'up',
  ],
  ['Default Schedule', 'schedule', '778eedad-5550-4de0-abb6-1320d13b5e18'],
  ['Default Target', 'target', '23409203-940a-4b4a-b70c-447475f18323'],
] as const;

export const selectAndSave = async (
  page: Page,
  label: string,
  selection: string,
) => {
  const row = await editRow(page, label);
  await choose(page, row.getByRole('combobox'), selection);
  await saveRow(row);
};

export const installEntityDefaults = async (
  page: Page,
  {
    missing = '',
    additionalPortLists = [],
  }: {
    missing?: string;
    additionalPortLists?: Option[];
  } = {},
) => {
  const {supplied, saved} = await interceptSettings(page, {fixtureOnly: true});
  const options = new Map<string, Option[]>();
  const coverage = entityDefaults.map(([label, entity, id, type]) => {
    const item = {
      '@_id': randomUUID(),
      name: `E2E ${label}`,
      ...(type ? {type} : {}),
      ...(entity === 'config' ? {usage_type: 'scan'} : {}),
    };
    const lookup = options.get(entity) ?? [];
    lookup.push(item);
    options.set(entity, lookup);
    if (label !== missing) {
      supplied.set(id, {'@_id': id, name: label, value: '0'});
    }
    return {label, id, item};
  });

  options.get('port_list')?.push(...additionalPortLists);
  for (const [entity, items] of options) {
    const command = `get_${entity}s`;
    await page.route(
      url => commandIs(url, command),
      route =>
        fulfillXml(
          route,
          xml({
            [command]: {
              [`${command}_response`]: {'@_status': '200', [entity]: items},
            },
          }),
        ),
    );
  }

  await page.route(
    url =>
      commandIs(url, 'wizard') && url.searchParams.get('name') === 'quick_task',
    route =>
      fulfillXml(
        route,
        xml({
          client_address: '192.0.2.1',
          wizard: {
            run_wizard_response: {
              response: {
                get_settings_response: '',
                get_configs_response: {config: options.get('config')},
                get_credentials_response: {
                  credential: options.get('credential'),
                },
              },
            },
          },
        }),
      ),
  );
  return {coverage, saved, supplied};
};

export const verifyCreationDefaults = async (
  page: Page,
  coverage: Awaited<ReturnType<typeof installEntityDefaults>>['coverage'],
) => {
  const name = (label: string) => {
    const row = coverage.find(candidate => candidate.label === label);
    if (!row) throw new Error(`Missing fixture for ${label}`);
    return row.item.name;
  };

  await page.goto('/tasks');
  await page.getByTitle('New Task Menu', {exact: true}).click();
  await page.getByRole('menuitem', {name: 'New Task', exact: true}).click();
  let dialog = page.getByRole('dialog');
  for (const [field, label] of [
    ['target_id', 'Default Target'],
    ['schedule_id', 'Default Schedule'],
    ['scanner_id', 'Default OpenVAS Scanner'],
    ['config_id', 'Default OpenVAS Scan Config'],
  ]) {
    await expect(
      dialog.locator(`[name="${field}"][type="hidden"]`),
    ).toHaveValue(
      coverage.find(row => row.label === label)?.item['@_id'] ?? '',
    );
  }
  await expect(
    dialog.getByText(name('Default Alert'), {exact: true}),
  ).toBeVisible();
  await dialog.getByTestId('dialog-close-button').click();

  await page.getByTitle('Task Wizards Menu', {exact: true}).click();
  await page
    .getByRole('menuitem', {name: 'Advanced Task Wizard', exact: true})
    .click();
  dialog = page.getByRole('dialog');
  for (const [field, label] of [
    ['sshCredential', 'Default SSH Credential'],
    ['smbCredential', 'Default SMB Credential'],
    ['esxiCredential', 'Default ESXi Credential'],
  ]) {
    await expect(
      dialog.locator(`[name="${field}"][type="hidden"]`),
    ).toHaveValue(
      coverage.find(row => row.label === label)?.item['@_id'] ?? '',
    );
  }
  await dialog.getByTestId('dialog-close-button').click();

  await page.goto('/audits');
  await page.getByTitle('New Audit', {exact: true}).click();
  dialog = page.getByRole('dialog');
  for (const [field, label] of [
    ['targetId', 'Default Target'],
    ['scheduleId', 'Default Schedule'],
    ['scanner_id', 'Default OpenVAS Scanner'],
  ]) {
    await expect(
      dialog.locator(`[name="${field}"][type="hidden"]`),
    ).toHaveValue(
      coverage.find(row => row.label === label)?.item['@_id'] ?? '',
    );
  }
  await expect(
    dialog.getByText(name('Default Alert'), {exact: true}),
  ).toBeVisible();
  await dialog.getByTestId('dialog-close-button').click();
};
