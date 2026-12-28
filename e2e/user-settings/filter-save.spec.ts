/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  choose,
  commandIs,
  editRow,
  expect,
  fulfillXml,
  interceptSettings,
  openSettings,
  postFields,
  rowByLabel,
  openTab,
  test,
  xml,
} from 'e2e/user-settings/settings-helpers';
import {randomUUID} from 'node:crypto';

test('keeps the previous filter after a rejected save', async ({
  settingsPage: page,
}) => {
  const label = 'Port Lists Filter';
  const settingId = '7d52d575-baeb-4d98-bb68-e1730dbc6236';
  const original = {
    '@_id': randomUUID(),
    name: 'Original Port Lists filter',
    type: 'port_list',
    term: 'rows=161',
  };
  const rejected = {
    '@_id': randomUUID(),
    name: 'Rejected Port Lists filter',
    type: 'port_list',
    term: 'rows=162',
  };
  const {supplied, saved} = await interceptSettings(page, {fixtureOnly: true});
  supplied.set(settingId, {
    '@_id': settingId,
    name: label,
    value: original['@_id'],
  });

  await page.route(
    url => commandIs(url, 'get_filters'),
    route =>
      fulfillXml(
        route,
        xml({
          get_filters: {
            get_filters_response: {
              '@_status': '200',
              filter: [original, rejected],
            },
          },
        }),
      ),
  );
  await page.route(
    url =>
      commandIs(url, 'get_filter') &&
      url.searchParams.get('filter_id') === original['@_id'],
    route =>
      fulfillXml(
        route,
        xml({
          get_filter: {
            get_filters_response: {'@_status': '200', filter: original},
          },
        }),
      ),
  );
  await page.route('**/gmp', async route => {
    const form = await postFields(route.request());
    if (
      form?.get('cmd') !== 'save_setting' ||
      form.get('setting_id') !== settingId
    ) {
      await route.fallback();
      return;
    }
    expect(form.get('setting_value')).toBe(rejected['@_id']);
    await route.fulfill({
      status: 400,
      contentType: 'text/xml',
      body: '<envelope><action_result><message>Audit save rejected</message></action_result></envelope>',
    });
  });

  const delayedFilter = 'Agent Groups Filter';
  const delayedId = '391fc4f4-9f6c-4f0e-a689-37dd7d70d144';
  supplied.set(delayedId, {'@_id': delayedId, name: delayedFilter, value: ''});
  const releaseFilter = Promise.withResolvers<void>();
  await page.route(
    url =>
      commandIs(url, 'get_setting') &&
      url.searchParams.get('setting_id') === delayedId,
    async route => {
      await releaseFilter.promise;
      await route.fallback();
    },
  );

  try {
    await openSettings(page);
    await expect(
      rowByLabel(page, 'Date & Time Format').getByTitle('Date & Time Format', {
        exact: true,
      }),
    ).toBeVisible();
    await openTab(page, 'Severity');
    await expect(
      rowByLabel(page, 'Dynamic Severity').getByTitle('Dynamic Severity', {
        exact: true,
      }),
    ).toBeVisible();
    await openTab(page, 'Defaults');
    await expect(
      rowByLabel(page, 'Default Port List').getByTitle('Default Port List', {
        exact: true,
      }),
    ).toBeVisible();
    await openTab(page, 'Filters');
    await expect(
      rowByLabel(page, delayedFilter).getByTitle(delayedFilter, {exact: true}),
    ).toHaveCount(0);
    const row = rowByLabel(page, label);
    await expect(row.getByRole('link', {name: original.name})).toBeVisible();
    await editRow(page, label);
    await choose(page, row.getByRole('combobox'), rejected.name);
    releaseFilter.resolve();
    await expect(
      rowByLabel(page, delayedFilter).getByTitle(delayedFilter, {exact: true}),
    ).toBeVisible();
    await expect(row.getByRole('combobox')).toHaveValue(rejected.name);
    await row.getByTitle('Save', {exact: true}).click();
    await expect(row).toContainText('Audit save rejected');
    await row.getByTitle('Cancel', {exact: true}).click();
    expect(saved).toEqual([]);
    await expect(row.getByRole('link', {name: original.name})).toBeVisible();
  } finally {
    releaseFilter.resolve();
  }
});
