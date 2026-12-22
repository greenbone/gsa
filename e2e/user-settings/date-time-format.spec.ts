/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type Page} from 'e2e/fixtures';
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
  rowByLabel,
  saveRow,
  test,
  xml,
} from 'e2e/user-settings/settings-helpers';

const readCachedFormats = (page: Page) =>
  page.evaluate(() => {
    const username = localStorage.getItem('username');
    return [
      localStorage.getItem(`userInterfaceTimeFormat:${username}`),
      localStorage.getItem(`userInterfaceDateFormat:${username}`),
    ];
  });

test('saved date and time formats reach entity timestamps', async ({
  settingsPage: page,
}) => {
  const timestampPortList = '9394a352-4602-4621-875f-b384c5bfd68e';
  const detailsPath = '/port-list/' + timestampPortList;
  const timeId = '11deb7ff-550b-4950-aacf-06faeb7c61b9';
  const dateId = 'd9857b7c-1159-4193-9bc0-18fae5473a69';
  const {supplied, saved} = await interceptSettings(page, {fixtureOnly: true});
  for (const [id, name] of [
    [timeId, 'User Interface Time Format'],
    [dateId, 'User Interface Date Format'],
  ]) {
    supplied.set(id, {'@_id': id, name, value: 'system_default'});
  }
  await page.evaluate(() => localStorage.setItem('timezone', 'UTC'));
  const mockPortList = (tab: Page) =>
    tab.route(
      url =>
        commandIs(url, 'get_port_list') &&
        url.searchParams.get('port_list_id') === timestampPortList,
      route =>
        fulfillXml(
          route,
          `<get_port_list><get_port_lists_response status="200"><port_list id="${timestampPortList}"><name>E2E date example</name><creation_time>2026-07-21T17:11:00Z</creation_time><modification_time>2026-11-25T08:56:00Z</modification_time></port_list></get_port_lists_response></get_port_list>`,
        ),
    );
  await mockPortList(page);

  const assertTimestamps = async (
    tab: Page,
    created: string,
    modified: string,
  ) => {
    for (const [label, value] of [
      ['Created:', created],
      ['Modified:', modified],
    ]) {
      const timestamp = tab
        .getByTestId('entity-info')
        .getByRole('row')
        .filter({has: tab.getByRole('cell', {name: label, exact: true})})
        .locator('span');
      const expected = value + ' Coordinated Universal Time';
      await expect(timestamp).toHaveText(expected);
      await expect(timestamp).toHaveAttribute('title', expected);
    }
  };
  const assertCustom = (tab = page) =>
    assertTimestamps(tab, 'Tue, 21 Jul 2026 17:11', 'Wed, 25 Nov 2026 8:56');
  const assertDefault = (tab = page) =>
    assertTimestamps(
      tab,
      'Tue, Jul 21, 2026 5:11 PM',
      'Wed, Nov 25, 2026 8:56 AM',
    );

  const pendingInitialSettings = Promise.withResolvers<void>();
  const staleSettings = xml({
    get_settings: {
      get_settings_response: {
        '@_status': '200',
        setting: [...supplied.values()],
      },
    },
  });
  let holdInitialSettings = true;
  await page.route(
    url => commandIs(url, 'get_settings'),
    async route => {
      if (!holdInitialSettings) {
        await route.fallback();
        return;
      }
      holdInitialSettings = false;
      await pendingInitialSettings.promise;
      await route.fulfill({
        contentType: 'text/xml',
        headers: {'x-e2e-settings': 'stale'},
        body: `<envelope>${staleSettings}</envelope>`,
      });
    },
  );

  const staleResponse = page.waitForResponse(
    response => response.headers()['x-e2e-settings'] === 'stale',
  );
  const row = rowByLabel(page, 'Date & Time Format');
  const secondTab = await page.context().newPage();
  try {
    await mockPortList(secondTab);
    // Keep this tab on the initial settings so only storage events can update it.
    await secondTab.route(
      url => commandIs(url, 'get_settings'),
      route => route.abort(),
    );
    await secondTab.goto(detailsPath);
    await assertDefault(secondTab);

    await page.goto('/user-settings');
    await editRow(page, 'Date & Time Format');
    await editor(row, 'isUserInterfaceTimeDateDefault').uncheck();
    await choose(page, row.getByRole('combobox', {name: 'Time Format'}), '24h');
    await choose(
      page,
      row.getByRole('combobox', {name: 'Date Format'}),
      'Weekday, Day, Month, Year',
    );
    await saveRow(row);
    await assertCustom(secondTab);
  } finally {
    pendingInitialSettings.resolve();
    await secondTab.close();
  }
  await (await staleResponse).finished();
  // Let the browser process the completed XHR before checking storage.
  await page.evaluate(
    () =>
      new Promise(resolve => requestAnimationFrame(() => resolve(undefined))),
  );
  expect(saved).toEqual([
    {id: timeId, value: '24'},
    {id: dateId, value: 'wdmy'},
  ]);
  expect(await readCachedFormats(page)).toEqual(['24', 'wdmy']);
  await page.goto(detailsPath);
  await assertCustom();

  const pendingSettings = Promise.withResolvers<void>();
  await page.route(
    url => commandIs(url, 'get_settings'),
    async route => {
      await pendingSettings.promise;
      await route.fallback();
    },
  );
  try {
    await page.reload();
    await assertCustom();
  } finally {
    pendingSettings.resolve();
  }
  await assertCustom();

  await openSettings(page);
  await editRow(page, 'Date & Time Format');
  await page.route('**/gmp', async route => {
    const fields = await postFields(route.request());
    if (
      fields?.get('cmd') === 'save_setting' &&
      fields.get('setting_id') === timeId &&
      fields.get('setting_value') === '12'
    ) {
      await route.fulfill({status: 500});
      return;
    }
    await route.fallback();
  });
  await choose(page, row.getByRole('combobox', {name: 'Time Format'}), '12h');
  await row.getByTitle('Save', {exact: true}).click();
  await expect(
    row.getByText(/An error occurred while saving the setting/),
  ).toBeVisible();
  await expect(row.getByTitle('Save', {exact: true})).toBeVisible();
  expect(await readCachedFormats(page)).toEqual(['24', 'wdmy']);
  await page.goto(detailsPath);
  await assertCustom();

  await openSettings(page);
  await editRow(page, 'Date & Time Format');
  await editor(row, 'isUserInterfaceTimeDateDefault').check();
  await saveRow(row);
  expect(saved.slice(-2)).toEqual([
    {id: timeId, value: 'system_default'},
    {id: dateId, value: 'system_default'},
  ]);
  await page.goto(detailsPath);
  await assertDefault();

  await page.route(
    url => commandIs(url, 'get_settings'),
    route => route.abort(),
  );
  await page.evaluate(() => {
    const username = localStorage.getItem('username');
    localStorage.setItem(`userInterfaceTimeFormat:${username}`, '24');
    localStorage.setItem(`userInterfaceDateFormat:${username}`, 'wdmy');
  });
  await page.reload();
  await assertCustom();

  await test.step('ignore a pending response after the account changes', async () => {
    const requestStarted = Promise.withResolvers<void>();
    const releaseResponse = Promise.withResolvers<void>();
    const isSettingsRequest = (url: URL) => commandIs(url, 'get_settings');
    await page.route(isSettingsRequest, async route => {
      requestStarted.resolve();
      await releaseResponse.promise;
      await fulfillXml(route, staleSettings);
    });
    const response = page.waitForResponse(response =>
      isSettingsRequest(new URL(response.url())),
    );
    const username = await page.evaluate(() =>
      localStorage.getItem('username'),
    );
    try {
      await page.reload();
      await requestStarted.promise;
      await assertCustom();
      await page.evaluate(() =>
        localStorage.setItem('username', 'other-format-account'),
      );
      releaseResponse.resolve();
      await (await response).finished();
      await page.evaluate(
        () =>
          new Promise(resolve =>
            requestAnimationFrame(() => resolve(undefined)),
          ),
      );
      expect(
        await page.evaluate(
          previous =>
            localStorage.getItem(`userInterfaceDateFormat:${previous}`),
          username,
        ),
      ).toBe('wdmy');
      await page.unroute(isSettingsRequest);
      await page.route(isSettingsRequest, route => route.abort());
      await page.reload();
      await assertDefault();
      expect(await readCachedFormats(page)).toEqual([null, null]);
    } finally {
      releaseResponse.resolve();
      await page.evaluate(previous => {
        if (previous === null) localStorage.removeItem('username');
        else localStorage.setItem('username', previous);
      }, username);
    }
    await page.reload();
    await assertCustom();
  });
});

for (const rejected of ['time', 'date'] as const) {
  test(`retries the date and time draft after the ${rejected} write fails`, async ({
    settingsPage: page,
  }) => {
    const timeId = '11deb7ff-550b-4950-aacf-06faeb7c61b9';
    const dateId = 'd9857b7c-1159-4193-9bc0-18fae5473a69';
    const {supplied, saved} = await interceptSettings(page, {
      fixtureOnly: true,
    });
    supplied.set(timeId, {
      '@_id': timeId,
      name: 'User Interface Time Format',
      value: '24',
    });
    supplied.set(dateId, {
      '@_id': dateId,
      name: 'User Interface Date Format',
      value: 'wdmy',
    });
    const rejectedId = rejected === 'time' ? timeId : dateId;
    let rejectOnce = true;
    await page.route('**/gmp', async route => {
      const fields = await postFields(route.request());
      if (
        rejectOnce &&
        fields?.get('cmd') === 'save_setting' &&
        fields.get('setting_id') === rejectedId
      ) {
        rejectOnce = false;
        await route.fulfill({status: 500});
        return;
      }
      await route.fallback();
    });

    await openSettings(page);
    const row = await editRow(page, 'Date & Time Format');
    const systemDefault = editor(row, 'isUserInterfaceTimeDateDefault');
    await systemDefault.check();
    await row.getByTitle('Save', {exact: true}).click();
    await expect(
      row.getByText(/An error occurred while saving the setting/),
    ).toBeVisible();
    await expect(systemDefault).toBeChecked();
    expect(saved).toEqual([
      {id: rejected === 'time' ? dateId : timeId, value: 'system_default'},
    ]);

    await saveRow(row);
    expect(saved.slice(-2)).toEqual([
      {id: timeId, value: 'system_default'},
      {id: dateId, value: 'system_default'},
    ]);
    await page.reload();
    await expect(row.getByText('System Default', {exact: false})).toHaveCount(
      2,
    );
  });
}

test('keeps a pending format save within its original session', async ({
  settingsPage: page,
}) => {
  const timeId = '11deb7ff-550b-4950-aacf-06faeb7c61b9';
  const dateId = 'd9857b7c-1159-4193-9bc0-18fae5473a69';
  const {supplied, saved} = await interceptSettings(page, {fixtureOnly: true});
  supplied.set(timeId, {
    '@_id': timeId,
    name: 'User Interface Time Format',
    value: '24',
  });
  supplied.set(dateId, {
    '@_id': dateId,
    name: 'User Interface Date Format',
    value: 'wdmy',
  });
  await openSettings(page);
  const row = await editRow(page, 'Date & Time Format');
  const systemDefault = editor(row, 'isUserInterfaceTimeDateDefault');
  await systemDefault.check();
  const firstWrite = Promise.withResolvers<void>();
  const releaseWrite = Promise.withResolvers<void>();
  await page.route('**/gmp', async route => {
    const form = await postFields(route.request());
    if (
      form?.get('cmd') === 'save_setting' &&
      form.get('setting_id') === timeId
    ) {
      firstWrite.resolve();
      await releaseWrite.promise;
    }
    await route.fallback();
  });

  const previousIdentity = await page.evaluate(() =>
    localStorage.getItem('username'),
  );
  try {
    await row.getByTitle('Save', {exact: true}).click();
    await firstWrite.promise;
    await expect(systemDefault).toBeDisabled();
    for (const action of ['save-icon', 'reset-icon', 'X-icon']) {
      await expect(row.getByTestId(action)).toBeDisabled();
    }
    await page.evaluate(() =>
      localStorage.setItem('username', 'different-session'),
    );
    releaseWrite.resolve();
    await expect(row.getByTitle('Save', {exact: true})).toBeEnabled();
    expect(saved).toEqual([{id: timeId, value: 'system_default'}]);
    expect(
      await page.evaluate(
        username => localStorage.getItem(`userInterfaceTimeFormat:${username}`),
        previousIdentity,
      ),
    ).toBe('24');
    expect(supplied.get(dateId)?.value).toBe('wdmy');
  } finally {
    releaseWrite.resolve();
    await page.evaluate(previous => {
      if (previous === null) localStorage.removeItem('username');
      else localStorage.setItem('username', previous);
    }, previousIdentity);
  }
});

test('updates task and audit report tooltips when date preferences arrive', async ({
  settingsPage: page,
}) => {
  const id = '7d1beff8-4e8d-4c73-adbf-e80cb4ada2b1';
  const dateId = 'd9857b7c-1159-4193-9bc0-18fae5473a69';
  const settingsXml = xml({
    get_settings: {
      get_settings_response: {
        '@_status': '200',
        setting: {
          '@_id': dateId,
          name: 'User Interface Date Format',
          value: 'wdmy',
        },
      },
    },
  });
  await page.route(
    url => commandIs(url, 'get_task') && url.searchParams.get('task_id') === id,
    route =>
      fulfillXml(
        route,
        `<get_task><get_tasks_response status="200"><task id="${id}"><name>E2E tooltip</name><status>Done</status><usage_type>${new URL(page.url()).pathname.startsWith('/audit/') ? 'audit' : 'scan'}</usage_type><last_report><report id="${id}"><scan_start>2019-07-30T13:23:34Z</scan_start></report></last_report></task></get_tasks_response></get_task>`,
      ),
  );

  for (const entity of ['Task', 'Audit']) {
    await page.evaluate(() => {
      const username = localStorage.getItem('username');
      localStorage.removeItem(`userInterfaceDateFormat:${username}`);
    });
    const releaseSettings = Promise.withResolvers<void>();
    const isSettingsRequest = (url: URL) => commandIs(url, 'get_settings');
    await page.route(isSettingsRequest, async route => {
      await releaseSettings.promise;
      await fulfillXml(route, settingsXml);
    });
    try {
      await page.goto('/' + entity.toLowerCase() + '/' + id);
      await expect(
        page.getByTitle(
          `Last Report for ${entity} E2E tooltip from 07/30/2019`,
        ),
      ).toBeVisible();
      releaseSettings.resolve();
      await expect(
        page.getByTitle(
          `Last Report for ${entity} E2E tooltip from 30/07/2019`,
        ),
      ).toBeVisible();
    } finally {
      releaseSettings.resolve();
      await page.unroute(isSettingsRequest);
    }
  }
});
