/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type Locator} from '@playwright/test';
import {
  installEntityDefaults,
  selectAndSave,
  verifyCreationDefaults,
} from 'e2e/user-settings/entity-defaults';
import {filters} from 'e2e/user-settings/filter-defaults';
import {inspectDestination} from 'e2e/user-settings/filter-destinations';
import {
  choose,
  commandIs,
  editRow,
  expect,
  fulfillXml,
  interceptSettings,
  openSettings,
  postFields,
  reloadSettings,
  rowByLabel,
  rows,
  saveRow,
  test,
  xml,
} from 'e2e/user-settings/settings-helpers';

interface Option {
  '@_id': string;
  name: string;
}

test.use({actionTimeout: 8_000});
import {randomUUID} from 'node:crypto';

const option = (name: string): Option => ({'@_id': randomUUID(), name});

const lookupResponse = (
  command: string,
  itemTag: string,
  options: Option[],
  responseCommand = command,
) =>
  xml({
    [command]: {
      [`${responseCommand}_response`]: {
        '@_status': '200',
        [itemTag]: options,
      },
    },
  });

const valueCell = (row: Locator) => row.getByRole('cell').nth(1);

test('Defaults saves, prefills supported creation dialogs, and clears all ten defaults', async ({
  settingsPage: page,
}) => {
  const {coverage, saved} = await installEntityDefaults(page);
  await openSettings(page, 'Defaults');
  await expect(rows(page)).toHaveCount(coverage.length);
  for (const {label, id, item} of coverage) {
    await selectAndSave(page, label, item.name);
    expect(saved.at(-1)).toEqual({id, value: item['@_id']});
  }

  await reloadSettings(page);
  for (const {label, item} of coverage) {
    await expect(
      valueCell(rowByLabel(page, label)).getByRole('link', {name: item.name}),
    ).toBeVisible();
  }

  await verifyCreationDefaults(page, coverage);

  await openSettings(page, 'Defaults');
  for (const {label, id} of coverage) {
    await selectAndSave(page, label, '--');
    expect(saved.at(-1)).toEqual({id, value: '0'});
  }
  await reloadSettings(page);
  for (const {label} of coverage) {
    await expect(valueCell(rowByLabel(page, label))).toHaveText('None');
  }
});

test('New Target preselects saved Port List and SNMP defaults', async ({
  settingsPage: page,
}) => {
  const alternatePortList = option('E2E Alternate Port List');
  const builtInPortList = {
    '@_id': '33d0cd82-57c6-11e1-8ed1-406186ea4fc5',
    name: 'All IANA assigned TCP',
  };
  const {coverage, saved} = await installEntityDefaults(page, {
    additionalPortLists: [alternatePortList, builtInPortList],
  });
  const targetDefaults = coverage.filter(
    ({label}) =>
      label === 'Default Port List' || label === 'Default SNMP Credential',
  );
  await openSettings(page, 'Defaults');
  for (const {label, id, item} of targetDefaults) {
    await selectAndSave(page, label, item.name);
    expect(saved.at(-1)).toEqual({id, value: item['@_id']});
  }
  await reloadSettings(page);

  await page.goto('/targets');
  await page.getByTitle('New Target', {exact: true}).click();
  const dialog = page.getByRole('dialog', {name: 'New Target'});
  await expect(dialog).toBeVisible();

  for (const {label, item} of targetDefaults) {
    const field =
      label === 'Default Port List' ? 'portListId' : 'snmpCredentialId';
    await expect(
      dialog.locator(`input[type="hidden"][name="${field}"]`),
      label,
    ).toHaveValue(item['@_id']);
  }
  const portListSelector = dialog
    .getByTestId('form-group')
    .filter({has: page.getByText('Port List', {exact: true})})
    .getByRole('combobox');
  await choose(page, portListSelector, alternatePortList.name);
  await expect(
    dialog.locator('input[type="hidden"][name="portListId"]'),
  ).toHaveValue(alternatePortList['@_id']);
  await dialog.getByTestId('dialog-close-button').click();

  const pendingPreferences = Promise.withResolvers<void>();
  let holdPreferences = true;
  await page.route(
    url => commandIs(url, 'get_settings'),
    async route => {
      if (holdPreferences) await pendingPreferences.promise;
      await route.fallback();
    },
  );
  const requests: FormData[] = [];
  await page.route('**/gmp', async route => {
    const fields = await postFields(route.request());
    if (fields?.get('cmd') !== 'create_target') {
      await route.fallback();
      return;
    }
    requests.push(fields);
    await fulfillXml(
      route,
      '<action_result><id>new-fixture-target</id><action>create_target</action><message>OK</message></action_result>',
    );
  });

  const openTarget = page.getByTitle('New Target', {exact: true});
  const save = dialog.getByRole('button', {name: 'Save', exact: true});
  const selectedPortList = dialog.locator(
    'input[type="hidden"][name="portListId"]',
  );
  try {
    await openTarget.click();
    await expect(selectedPortList).toHaveValue(builtInPortList['@_id']);
    await save.click();
    await expect(dialog).toHaveCount(0);
    expect(requests.map(request => request.get('port_list_id'))).toEqual([
      builtInPortList['@_id'],
    ]);

    await openTarget.click();
    await choose(page, portListSelector, alternatePortList.name);
    holdPreferences = false;
    pendingPreferences.resolve();
    const snmpDefault = targetDefaults.find(
      ({label}) => label === 'Default SNMP Credential',
    );
    if (!snmpDefault) throw new Error('Missing SNMP default fixture');
    await expect(
      dialog.locator('input[type="hidden"][name="snmpCredentialId"]'),
    ).toHaveValue(snmpDefault.item['@_id']);
    await expect(selectedPortList).toHaveValue(alternatePortList['@_id']);
    await dialog.getByTestId('dialog-close-button').click();
  } finally {
    pendingPreferences.resolve();
  }

  await page.route(
    url => commandIs(url, 'get_port_lists'),
    route =>
      fulfillXml(
        route,
        lookupResponse('get_port_lists', 'port_list', [alternatePortList]),
      ),
  );
  await page.goto('/targets');
  await openTarget.click();
  await expect(portListSelector).toBeVisible();
  await expect(selectedPortList).toHaveValue('');
  await save.click();
  await expect(dialog.getByText('Please select a port list.')).toBeVisible();
  expect(requests).toHaveLength(1);
  await choose(page, portListSelector, alternatePortList.name);
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(requests.at(-1)?.get('port_list_id')).toBe(alternatePortList['@_id']);
});

test('saving a previously unset SSH default preserves the SMB default', async ({
  settingsPage: page,
}) => {
  const {coverage, saved, supplied} = await installEntityDefaults(page, {
    missing: 'Default SSH Credential',
  });
  const ssh = coverage.find(row => row.label === 'Default SSH Credential');
  const smb = coverage.find(row => row.label === 'Default SMB Credential');
  if (!ssh || !smb) throw new Error('Missing SSH or SMB fixture');

  await openSettings(page, 'Defaults');
  await selectAndSave(page, smb.label, smb.item.name);
  const row = await editRow(page, ssh.label);
  await choose(page, row.getByRole('combobox'), ssh.item.name);
  // Allow the write after the settings page has loaded without an SSH row ID.
  supplied.set(ssh.id, {'@_id': ssh.id, name: ssh.label, value: '0'});
  await saveRow(row);
  expect(saved.slice(-2)).toEqual([
    {id: smb.id, value: smb.item['@_id']},
    {id: ssh.id, value: ssh.item['@_id']},
  ]);
  await reloadSettings(page);
  for (const {label, item} of [ssh, smb]) {
    await expect(
      rowByLabel(page, label).getByRole('link', {name: item.name}),
    ).toHaveAttribute('href', `/credential/${item['@_id']}`);
  }
});

test('Filters saves, applies, and clears all defaults', async ({
  settingsPage: page,
}, testInfo) => {
  testInfo.setTimeout(420_000);
  const coverage = filters.map(([title, type, id], index) => ({
    title,
    label: `${title} Filter`,
    id,
    rows: 101 + index,
    filter: {
      ...option(`E2E ${title} filter`),
      type,
      term: `rows=${101 + index}`,
    },
  }));
  const {supplied, saved} = await interceptSettings(page, {fixtureOnly: true});

  for (const {id, label} of coverage) {
    supplied.set(id, {'@_id': id, name: label, value: ''});
  }
  await page.route(
    url => commandIs(url, 'get_filters'),
    route =>
      fulfillXml(
        route,
        lookupResponse(
          'get_filters',
          'filter',
          coverage.map(({filter}) => filter),
        ),
      ),
  );
  await page.route(
    url => commandIs(url, 'get_filter'),
    async route => {
      const id = new URL(route.request().url()).searchParams.get('filter_id');
      const selected = coverage.find(({filter}) => filter['@_id'] === id);
      if (!selected) {
        await route.fallback();
        return;
      }
      await fulfillXml(
        route,
        lookupResponse(
          'get_filter',
          'filter',
          [selected.filter],
          'get_filters',
        ),
      );
    },
  );

  await openSettings(page, 'Filters');
  await expect(rows(page)).toHaveCount(filters.length);
  for (const {label, id, filter} of coverage) {
    await test.step(`Save ${label}`, async () => {
      await selectAndSave(page, label, filter.name);
      expect(saved.at(-1)).toEqual({id, value: filter['@_id']});
    });
  }

  await reloadSettings(page);
  for (const {label, filter} of coverage) {
    await expect(
      valueCell(rowByLabel(page, label)).getByRole('link', {name: filter.name}),
    ).toHaveAttribute('href', `/filter/${filter['@_id']}`);
  }

  for (const mode of ['default', 'explicit'] as const) {
    for (const {title, rows, filter} of coverage) {
      await test.step(`Check ${mode} filter on ${title}`, () =>
        inspectDestination(page, title, filter['@_id'], rows, mode, {
          inSession: true,
        }));
    }
  }

  await openSettings(page, 'Filters');
  for (const {label, id} of coverage) {
    await selectAndSave(page, label, 'None');
    expect(saved.at(-1)).toEqual({id, value: ''});
  }

  await reloadSettings(page);
  for (const {label} of coverage) {
    await expect(valueCell(rowByLabel(page, label))).toHaveText('None');
  }
  for (const {title, rows, filter} of coverage) {
    await test.step(`Check cleared ${title} default`, () =>
      inspectDestination(page, title, filter['@_id'], rows, 'cleared', {
        inSession: true,
      }));
  }
});
