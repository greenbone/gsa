/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type Locator} from '@playwright/test';
import {login} from 'e2e/credentials';
import {test as fixtureTest, type Page} from 'e2e/fixtures';
import {openReportExportFixture} from 'e2e/user-settings/report-export-fixture';
import {
  choose,
  commandIs,
  editor,
  editRow,
  expect,
  fulfillXml,
  interceptSettings,
  openSettings,
  postFields,
  reloadSettings,
  rowByLabel,
  saveRow,
  test,
} from 'e2e/user-settings/settings-helpers';

test.use({actionTimeout: 8_000});
fixtureTest.use({actionTimeout: 8_000});

const cancel = (row: Locator) =>
  row.getByTitle('Cancel', {exact: true}).click();

const assertValue = (page: Page, label: string, value: string) =>
  expect(rowByLabel(page, label).getByRole('cell').nth(1)).toHaveText(value);

const securitySetting = 'Security Intelligence Export';
const securityExport = 'Export Reports to OPENVAS SECURITY INTELLIGENCE';

test('General settings save and survive reload', async ({
  settingsPage: page,
}, testInfo) => {
  testInfo.setTimeout(220_000);
  const initial = await openSettings(page);

  let timezone = '';
  await test.step('Timezone', async () => {
    const row = await editRow(page, 'Timezone');
    const input = row.getByRole('combobox');
    timezone =
      (await input.inputValue()) === 'Europe/Berlin' ? 'UTC' : 'Europe/Berlin';
    await choose(page, input, timezone);
    await saveRow(row);
    await reloadSettings(page);
    await assertValue(page, 'Timezone', timezone);
    await page.goto('/port-lists');
    await expect(
      page.getByRole('banner').getByText(timezone, {exact: true}),
    ).toBeVisible();
    await openSettings(page);
  });

  await test.step('System default and custom date and time formats', async () => {
    const label = 'Date & Time Format';
    for (const systemDefault of [false, true]) {
      const row = await editRow(page, label);
      await editor(row, 'isUserInterfaceTimeDateDefault').setChecked(
        systemDefault,
      );
      if (!systemDefault) {
        await choose(
          page,
          row.getByRole('combobox', {name: 'Time Format', exact: true}),
          '12h',
        );
        await choose(
          page,
          row.getByRole('combobox', {name: 'Date Format', exact: true}),
          'Weekday, Day, Month, Year',
        );
      }
      const ids = initial.filter(setting =>
        ['User Interface Time Format', 'User Interface Date Format'].includes(
          setting.name,
        ),
      );
      expect(ids).toHaveLength(2);
      const responses = ids.map(setting =>
        page.waitForResponse(
          async response => {
            if (new URL(response.url()).pathname !== '/gmp') return false;
            const fields = await postFields(response.request());
            return (
              fields?.get('cmd') === 'save_setting' &&
              fields.get('setting_id') === setting['@_id']
            );
          },
          {timeout: 10_000},
        ),
      );
      const [writes] = await Promise.all([
        Promise.all(responses),
        saveRow(row),
      ]);
      for (const [index, response] of writes.entries()) {
        expect(response.status(), ids[index].name).toBe(200);
      }
      const persisted = await reloadSettings(page);
      expect(
        persisted.find(setting => setting.name === 'User Interface Time Format')
          ?.value,
        'Saved time format',
      ).toBe(systemDefault ? 'system_default' : '12');
      expect(
        persisted.find(setting => setting.name === 'User Interface Date Format')
          ?.value,
        'Saved date format',
      ).toBe(systemDefault ? 'system_default' : 'wdmy');
    }
  });

  await test.step('Rows per page and read-only maximum', async () => {
    const label = 'Rows Per Page';
    const row = await editRow(page, label);
    const input = editor(row, 'rowsPerPage');
    await input.fill('17');
    await saveRow(row);
    await reloadSettings(page);
    await assertValue(page, label, '17');
    const maximum = rowByLabel(page, 'Max Rows Per Page (immutable)');
    await expect(maximum.getByRole('cell').nth(1)).toHaveText(/^\d+$/);
    await expect(maximum.getByRole('cell').last()).toBeEmpty();
    const request = page.waitForRequest(candidate => {
      const url = new URL(candidate.url());
      return (
        commandIs(url, 'get_port_lists') &&
        /(?:^|\s)rows=17(?:$|\s)/.test(url.searchParams.get('filter') ?? '')
      );
    });
    await Promise.all([request, page.goto('/port-lists')]);
    await openSettings(page);
  });

  await test.step('Fixture rejection for zero rows per page', async () => {
    const setting = initial.find(
      candidate => candidate.name === 'Rows Per Page',
    );
    if (!setting) throw new Error('Rows Per Page setting is missing');
    const message = 'Rows per page requires a value of 1 or greater.';
    await page.route('**/gmp', async route => {
      const form = await postFields(route.request());
      if (
        form?.get('cmd') === 'save_setting' &&
        form.get('setting_id') === setting['@_id'] &&
        form.get('setting_value') === '0'
      ) {
        await route.fulfill({
          status: 400,
          contentType: 'text/xml',
          body: `<envelope><action_result><message>${message}</message></action_result></envelope>`,
        });
        return;
      }
      await route.fallback();
    });

    const row = await editRow(page, 'Rows Per Page');
    await editor(row, 'rowsPerPage').fill('0');
    await row.getByTitle('Save', {exact: true}).click();
    await expect(row).toContainText(message);
    await cancel(row);
    await assertValue(page, 'Rows Per Page', '17');
  });

  await test.step('Interface language', async () => {
    const row = await editRow(page, 'User Interface Language');
    await choose(page, row.getByRole('combobox'), 'German | Deutsch');
    await expect(row.getByTitle('Save', {exact: true})).toBeVisible();
    await row.getByTitle('Save', {exact: true}).click();
    await expect(
      rowByLabel(page, 'Sprache der Benutzeroberfläche'),
    ).toBeVisible();
    const persisted = await reloadSettings(page);
    expect(persisted).toContainEqual(
      expect.objectContaining({name: 'User Interface Language', value: 'de'}),
    );
    await assertValue(page, 'Sprache der Benutzeroberfläche', 'German');
    await page.goto('/port-lists');
    await expect(page.getByRole('heading', {name: /Portlisten/})).toBeVisible();
  });
});

test('Saved export filename templates are used by browser downloads', async ({
  settingsPage: page,
}) => {
  await openSettings(page);
  for (const [label, name, value] of [
    ['Details Export File Name', 'detailsExportFileName', 'e2e-detail-%T'],
    ['List Export File Name', 'listExportFileName', 'e2e-list-%T'],
    ['Report Export File Name', 'reportExportFileName', 'e2e-report-%T'],
  ]) {
    await test.step(label, async () => {
      const row = await editRow(page, label);
      await editor(row, name).fill(value);
      await saveRow(row);
      await reloadSettings(page);
      await assertValue(page, label, value);
    });
  }

  await test.step('Port List downloads use the saved detail and list filenames', async () => {
    await page.goto('/port-lists');
    const link = page.locator('a[href^="/port-list/"]').first();
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^\/port-list\//);
    if (!href) throw new Error('No live Port List is available for export');
    await page.goto(href);
    const [details] = await Promise.all([
      page.waitForEvent('download', {timeout: 10_000}),
      page.getByTitle('Export Port List as XML', {exact: true}).click(),
    ]);
    expect(details.suggestedFilename()).toMatch(/^e2e-detail-/);

    await page.goto('/port-lists');
    const [list] = await Promise.all([
      page.waitForEvent('download', {timeout: 10_000}),
      page.getByTitle('Export page contents', {exact: true}).click(),
    ]);
    expect(list.suggestedFilename()).toMatch(/^e2e-list-/);
    await openSettings(page);
  });

  await test.step('Report downloads use the saved report filename', async () => {
    await openReportExportFixture(page);
    await page.getByTitle('Download filtered Report', {exact: true}).click();
    const dialog = page.getByRole('dialog', {
      name: 'Compose Content for Scan Report',
    });
    const [download] = await Promise.all([
      page.waitForEvent('download', {timeout: 20_000}),
      dialog.getByTestId('dialog-save-button').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^e2e-report-/);
    await openSettings(page);
  });
});

test('Severity settings save and survive reload', async ({
  settingsPage: page,
}, testInfo) => {
  testInfo.annotations.push({
    type: 'verification limit',
    description:
      'Default Severity is verified through persistence. A scanner result without severity cannot be exercised through this browser test.',
  });
  await openSettings(page, 'Severity');
  const dynamic = await editRow(page, 'Dynamic Severity');
  const toggle = editor(dynamic, 'dynamicSeverity');
  const checked = !(await toggle.isChecked());
  await toggle.setChecked(checked);
  await saveRow(dynamic);

  const severity = await editRow(page, 'Default Severity');
  const value = editor(severity, 'defaultSeverity');
  const next = (await value.inputValue()) === '7.3' ? '6.2' : '7.3';
  await value.fill(next);
  await saveRow(severity);
  await openSettings(page, 'Severity');
  await assertValue(page, 'Dynamic Severity', checked ? 'Yes' : 'No');
  await assertValue(page, 'Default Severity', next);
});

fixtureTest(
  'Password editor validates and cancels without sending a change',
  async ({page}) => {
    await login(page);
    const requests: string[] = [];
    await page.route('**/gmp', async route => {
      const form = await postFields(route.request());
      if (form?.get('cmd') === 'change_password') {
        requests.push('change_password');
        await route.abort();
        return;
      }
      await route.fallback();
    });
    await page.goto('/user-settings');
    const row = await editRow(page, 'Password');
    await editor(row, 'oldPassword').fill('e2e-fake-old');
    await editor(row, 'newPassword').fill('e2e-fake-new');
    await editor(row, 'confPassword').fill('e2e-fake-confirmation');
    await expect(row).toContainText(
      'Confirmation does not match new password!',
    );
    await cancel(row);
    await expect(row.getByRole('cell').nth(1)).toHaveText('********');
    await editRow(page, 'Password');
    for (const name of ['oldPassword', 'newPassword', 'confPassword']) {
      await expect(editor(row, name)).toHaveValue('');
    }
    await cancel(row);
    expect(requests).toEqual([]);
  },
);

fixtureTest(
  'Fixtures exercise security export and operational settings',
  async ({page}) => {
    fixtureTest.setTimeout(90_000);
    const {supplied, saved} = await interceptSettings(page, {
      fixtureOnly: true,
    });
    const autoId = 'a09285b0-2d47-49b6-a4ef-946ee71f1d5c';
    const windowId = 'b741d47b-2734-40cb-94c8-fdc7a5ecb090';
    const exportId = '93545827-4b5c-441c-9e63-94717a0b77c8';
    supplied.set(autoId, {
      '@_id': autoId,
      name: 'Auto Cache Rebuild',
      value: '0',
    });
    supplied.set(windowId, {
      '@_id': windowId,
      name: 'Maintenance Window',
      value: '',
    });
    supplied.set(exportId, {
      '@_id': exportId,
      name: securitySetting,
      value: '0',
    });

    await page.route(
      url => commandIs(url, 'get_features'),
      route =>
        fulfillXml(
          route,
          '<get_features><get_features_response status="200"><feature enabled="1"><name>ENABLE_SECURITY_INTELLIGENCE_EXPORT</name></feature></get_features_response></get_features>',
        ),
    );
    await login(page);
    await openSettings(page);

    for (const [label, name, id] of [
      [securityExport, 'securityIntelligenceExport', exportId],
      ['Auto Cache Rebuild', 'autoCacheRebuild', autoId],
    ]) {
      await fixtureTest.step(label, async () => {
        const row = await editRow(page, label);
        await editor(row, name).check();
        await saveRow(row);
        expect(saved.at(-1)).toEqual({id, value: '1'});
        await reloadSettings(page);
        await assertValue(page, label, 'Yes');
        await editRow(page, label);
        await row.getByTitle('Clear', {exact: true}).click();
        await expect(editor(row, name)).not.toBeChecked();
        await cancel(row);
        await assertValue(page, label, 'Yes');
        await editRow(page, label);
        await row.getByTitle('Clear', {exact: true}).click();
        await saveRow(row);
        expect(saved.at(-1)).toEqual({id, value: '0'});
        await reloadSettings(page);
        await assertValue(page, label, 'No');
      });
    }

    await fixtureTest.step('Maintenance Window', async () => {
      const label = 'Maintenance Window';
      // Fix the browser date so the date picker always opens on known dates.
      await page.clock.setFixedTime(new Date('2030-01-10T12:00:00Z'));
      const row = await editRow(page, label);
      const startDate = row.getByTestId('datepicker-input').nth(0);
      const endDate = row.getByTestId('datepicker-input').nth(1);
      const startTime = editor(row, 'maintenanceWindowStart');
      const endTime = editor(row, 'maintenanceWindowEnd');
      const openEnd = editor(row, 'maintenanceWindowEndOpen');
      await expect(endDate).toBeDisabled();
      await expect(endTime).toBeDisabled();
      await choose(page, row.getByRole('combobox').nth(0), 'Europe/Berlin');
      await startDate.click();
      await page
        .getByRole('button', {name: '12 January 2030', exact: true})
        .click();
      await startTime.fill('09:30');
      await openEnd.uncheck();
      await endDate.click();
      await page
        .getByRole('button', {name: '13 January 2030', exact: true})
        .click();
      await endTime.fill('10:45');
      await choose(page, row.getByTestId('repeat-select'), 'Weekly');
      await saveRow(row);
      expect(saved.at(-1)).toEqual({
        id: windowId,
        value: expect.stringMatching(
          /DTSTART:20300112T083000Z[\s\S]*FREQ=WEEKLY/,
        ),
      });
      expect(saved.at(-1)?.value).toMatch(/DURATION:P1DT1H15M/);
      await page.clock.setFixedTime(new Date());
      await reloadSettings(page);
      await expect(rowByLabel(page, label)).toContainText('weekly');
      await editRow(page, label);
      await row.getByTitle('Clear', {exact: true}).click();
      await expect(row.getByTitle('Save', {exact: true})).toHaveCount(0);
      expect(saved.at(-1)).toEqual({id: windowId, value: ''});
      await reloadSettings(page);
      await assertValue(page, label, 'No');
    });
  },
);
