/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  type Frame,
  type Locator,
  type Request,
  type Route,
} from '@playwright/test';
import {login} from 'e2e/credentials';
import {expect, test as base, type Page} from 'e2e/fixtures';
import {
  applyFilter,
  createUniqueUserName,
  createUserFromCurrentPage,
  deleteSingleUserFromList,
  gotoUsersPage,
  openListCreateDialog,
  passwordDefault,
  rowsByUserName,
} from 'e2e/users/users-helpers';
import XMLBuilder from 'fast-xml-builder';
import {XMLParser} from 'fast-xml-parser';

type TabName = 'General' | 'Severity' | 'Defaults' | 'Filters';

interface Setting {
  '@_id': string;
  name: string;
  value: string;
}

interface SavedSetting {
  id: string;
  value: string;
}

export const test = base.extend<{settingsPage: Page}>({
  settingsPage: async ({page, browser, baseURL}, use, testInfo) => {
    testInfo.setTimeout(150_000);
    const username = createUniqueUserName('e2e-my-settings');
    await login(page);
    await gotoUsersPage(page);

    const context = await browser.newContext({
      baseURL,
      locale: 'en-US',
      extraHTTPHeaders: {'Accept-Language': 'en-US,en;q=0.9'},
    });

    let created = false;
    try {
      await openListCreateDialog(page);
      await createUserFromCurrentPage(page, username);
      created = true;
      const settingsPage = await context.newPage();
      await login(settingsPage, {username, password: passwordDefault});
      await use(settingsPage);
    } finally {
      await context.close();
      await gotoUsersPage(page);
      if (created) {
        await deleteSingleUserFromList(page, username);
      } else {
        // Creation can succeed before its list assertion fails.
        await applyFilter(page, `name=${username}`);
        if (await rowsByUserName(page, username).count()) {
          await deleteSingleUserFromList(page, username);
        }
      }
    }
  },
});

export {expect};

export const rows = (page: Page) =>
  page.getByRole('row').filter({has: page.getByRole('cell')});

export const rowByLabel = (page: Page, label: string) =>
  rows(page).filter({
    has: page.locator('td:first-child').getByText(label, {exact: true}),
  });

const loadSettings = async (page: Page, navigate: () => Promise<unknown>) => {
  let settings: Setting[] = [];
  // The local backend can return an empty read while other tabs load data.
  // Retry only the navigation, so each save is submitted at most once.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    settings = await readSettings(page, navigate);
    if (settings.length > 0) {
      break;
    }
  }
  expect(settings, 'My Settings response').not.toHaveLength(0);
  return settings;
};

export const reloadSettings = (page: Page) =>
  loadSettings(page, () => page.reload());

export const openSettings = async (page: Page, tab: TabName = 'General') => {
  const settings = await loadSettings(page, () => page.goto('/user-settings'));
  const tabs = page.getByRole('tab');
  await expect(tabs.first()).toBeVisible();
  await openTab(page, tab);
  return settings;
};

export const openTab = async (page: Page, tab: TabName) => {
  const control = page.getByRole('tab', {name: tab, exact: true});
  if ((await control.getAttribute('aria-selected')) !== 'true') {
    await control.click();
  }
  await expect(control).toHaveAttribute('aria-selected', 'true');
};

export const editRow = async (page: Page, label: string) => {
  const row = rowByLabel(page, label);
  await row.getByTitle(label, {exact: true}).click();
  await expect(row.getByTitle('Save', {exact: true})).toBeVisible();
  return row;
};

export const saveRow = async (row: Locator) => {
  await row.getByTitle('Save', {exact: true}).click();
  await expect(row.getByTitle('Save', {exact: true})).toHaveCount(0);
};

export const editor = (row: Locator, name: string) =>
  row.locator(`input[name="${name}"]:not([type="hidden"])`);

export const choose = async (page: Page, input: Locator, label: string) => {
  await input.click();
  await page.getByRole('option', {name: label, exact: true}).click();
};

const xmlOptions = {ignoreAttributes: false, parseTagValue: false};
const parser = new XMLParser(xmlOptions);
const builder = new XMLBuilder({ignoreAttributes: false});

export const asArray = <T>(value?: T | T[]): T[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

const parseSettings = (xml: string): Setting[] =>
  asArray(
    parser.parse(xml).envelope?.get_settings?.get_settings_response?.setting,
  );

export const commandIs = (url: URL, command: string) =>
  url.pathname === '/gmp' && url.searchParams.get('cmd') === command;

const readSettings = async (page: Page, navigate: () => Promise<unknown>) => {
  let navigated = false;
  const settingsRequests = new Set<Request>();
  const markNavigation = (frame: Frame) => {
    if (frame === page.mainFrame()) navigated = true;
  };
  const trackSettingsRequest = (request: Request) => {
    if (navigated && commandIs(new URL(request.url()), 'get_settings')) {
      settingsRequests.add(request);
    }
  };

  // Capture the settings request from the new document. A response from the
  // previous page can arrive during navigation and lose its readable body.
  page.on('framenavigated', markNavigation);
  page.on('request', trackSettingsRequest);
  try {
    const [settings] = await Promise.all([
      page
        .waitForResponse(response => settingsRequests.has(response.request()))
        .then(async response => parseSettings(await response.text())),
      navigate(),
    ]);
    return settings;
  } finally {
    page.off('framenavigated', markNavigation);
    page.off('request', trackSettingsRequest);
  }
};

export const postFields = async (request: Request) => {
  const headers = request.headers();
  const body = request.postDataBuffer();
  if (request.method() !== 'POST' || !body || !headers['content-type']) {
    return undefined;
  }
  return new Response(new Uint8Array(body), {
    headers: {'content-type': headers['content-type']},
  }).formData();
};

export const fulfillXml = (route: Route, body: string) =>
  route.fulfill({
    contentType: 'text/xml',
    body: `<envelope>${body}</envelope>`,
  });

const settingsResponse = (settings: Setting[]) =>
  builder.build({
    get_settings: {
      get_settings_response: {'@_status': '200', setting: settings},
    },
  });

export const interceptSettings = async (
  page: Page,
  {fixtureOnly = false}: {fixtureOnly?: boolean} = {},
) => {
  const supplied = new Map<string, Setting>();
  const saved: SavedSetting[] = [];
  const success = '<action_result><message>OK</message></action_result>';

  await page.route('**/gmp', async route => {
    const form = await postFields(route.request());
    if (form?.get('cmd') !== 'save_setting') {
      await route.fallback();
      return;
    }

    const id = form.get('setting_id') ?? form.get('setting_name');
    if (typeof id !== 'string') {
      await route.abort();
      throw new Error('Missing setting ID or name in save request');
    }
    const value = form.get('setting_value');
    const setting = supplied.get(id);
    if (!setting && !fixtureOnly) {
      await route.fallback();
      return;
    }

    // Signing in can initialize the default dashboard in the background.
    if (fixtureOnly && id === 'd97eca9f-0386-4e5d-88f2-0ed7f60c0646') {
      await fulfillXml(route, success);
      return;
    }

    // An unexpected write in a fixture-only case must never hit the backend.
    if (!setting || typeof value !== 'string') {
      await route.abort();
      throw new Error(`Unexpected fixture save for setting ${id}`);
    }
    saved.push({id, value});
    supplied.set(id, {...setting, value});
    await fulfillXml(route, success);
  });

  await page.route(
    url => commandIs(url, 'get_settings'),
    async route => {
      if (supplied.size === 0) {
        await route.fallback();
        return;
      }
      const live = fixtureOnly
        ? []
        : parseSettings(await (await route.fetch()).text());
      const merged = new Map(live.map(setting => [setting['@_id'], setting]));
      for (const [id, setting] of supplied) {
        merged.set(id, setting);
      }
      await fulfillXml(route, settingsResponse([...merged.values()]));
    },
  );

  await page.route(
    url => commandIs(url, 'get_setting'),
    async route => {
      const id = new URL(route.request().url()).searchParams.get('setting_id');
      const setting = id && supplied.get(id);
      if (!setting) {
        await route.fallback();
        return;
      }
      await fulfillXml(route, settingsResponse([setting]));
    },
  );

  return {supplied, saved};
};

export const xml = (value: Record<string, unknown>): string =>
  builder.build(value);
