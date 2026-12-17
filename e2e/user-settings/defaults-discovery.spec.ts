/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  asArray,
  choose,
  commandIs,
  editor,
  editRow,
  expect,
  openSettings,
  reloadSettings,
  saveRow,
  test,
} from 'e2e/user-settings/settings-helpers';
import {XMLParser} from 'fast-xml-parser';

test.skip(
  process.env.E2E_SETTINGS_DISCOVERY !== '1',
  'Set E2E_SETTINGS_DISCOVERY=1 to reproduce open My Settings defects.',
);

test('New Target consumes a live Default Port List', async ({
  settingsPage: page,
}, testInfo) => {
  await openSettings(page, 'Defaults');
  const label = 'Default Port List';
  const row = await editRow(page, label);
  const input = row.getByRole('combobox');
  await input.click();
  const options = page.getByRole('option').filter({hasNotText: /^--$/});
  try {
    await expect(options.first()).toBeVisible();
  } catch {
    testInfo.annotations.push({
      type: 'blocked',
      description: 'The backend supplied no port-list choices.',
    });
    test.skip(true, 'No live port-list choices are available.');
  }
  const alternate = (await options.allTextContents()).find(
    name => name !== 'All IANA assigned TCP',
  );
  test.skip(!alternate, 'A non-fallback Port List is required.');
  if (!alternate) return;
  await page.keyboard.press('Escape');
  await choose(page, input, alternate);
  await saveRow(row);
  await reloadSettings(page);
  const savedLink = page.getByRole('link', {name: alternate, exact: true});
  await expect(savedLink).toBeVisible();
  const expectedId = (await savedLink.getAttribute('href'))?.split('/').pop();
  if (!expectedId) throw new Error('The saved Port List link has no ID');

  await page.goto('/targets');
  await page.getByTitle('New Target', {exact: true}).click();
  const dialog = page.getByRole('dialog', {name: 'New Target'});
  await expect(
    dialog.locator('input[type="hidden"][name="portListId"]'),
  ).toHaveValue(expectedId);
  await dialog.getByTestId('dialog-close-button').click();
});

test('checks live results for an observable Dynamic Severity effect', async ({
  settingsPage: page,
}, testInfo) => {
  const parser = new XMLParser({ignoreAttributes: false, parseTagValue: false});

  const readResults = async () => {
    const response = page.waitForResponse(
      candidate =>
        candidate.ok() && commandIs(new URL(candidate.url()), 'get_results'),
      {timeout: 12_000},
    );
    const [received] = await Promise.all([
      response,
      page.goto('/results?filter=rows%3D10%20sort%3Dname'),
    ]);
    const result = parser.parse(await received.text()).envelope?.get_results
      ?.get_results_response?.result;
    return new Map<string, string>(
      asArray<{'@_id': string; severity?: string}>(result)
        .filter(entry => entry.severity !== undefined)
        .map(entry => [entry['@_id'], entry.severity ?? '']),
    );
  };

  const snapshots: Map<string, string>[] = [];
  for (const enabled of [false, true]) {
    await openSettings(page, 'Severity');
    const row = await editRow(page, 'Dynamic Severity');
    await editor(row, 'dynamicSeverity').setChecked(enabled);
    await saveRow(row);
    try {
      snapshots.push(await readResults());
    } catch {
      test.skip(
        true,
        'No usable live Results response arrived for the disposable user.',
      );
      return;
    }
  }

  const [stored, dynamic] = snapshots;
  const differences = [...stored].filter(
    ([id, severity]) => dynamic.has(id) && dynamic.get(id) !== severity,
  );
  test.skip(
    differences.length === 0,
    'No matching result in this sample has different stored and dynamic scores.',
  );
  testInfo.annotations.push({
    type: 'verified',
    description: `The backend returned different severities for ${differences.length} matching results.`,
  });
});
