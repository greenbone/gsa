/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type Request} from '@playwright/test';
import {type Page} from 'e2e/fixtures';
import {filters} from 'e2e/user-settings/filter-defaults';
import {
  inspectDestination,
  type FilterTitle,
} from 'e2e/user-settings/filter-destinations';
import {
  choose,
  commandIs,
  editRow,
  expect,
  openSettings,
  postFields,
  reloadSettings,
  rowByLabel,
  test,
} from 'e2e/user-settings/settings-helpers';
import {XMLParser} from 'fast-xml-parser';
import {randomUUID} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {stripVTControlCharacters} from 'node:util';

type Stage =
  | 'Create'
  | 'Dropdown'
  | 'Save'
  | 'Stored value'
  | 'Settings reload'
  | 'Destination'
  | 'Clear'
  | 'Clear persistence'
  | 'Destination after clear';
type AuditResult = {filter: FilterTitle; stage: Stage; result: string};

const parser = new XMLParser({parseTagValue: false});
const action = (body: string) => parser.parse(body).envelope?.action_result;
const errorSummary = (error: unknown) =>
  stripVTControlCharacters(
    error instanceof Error ? error.message.split('\n', 1)[0] : String(error),
  );

const saveSelection = async (page: Page, label: string, id: string) => {
  const row = rowByLabel(page, label);
  const response = page.waitForResponse(
    async candidate => {
      if (new URL(candidate.url()).pathname !== '/gmp') return false;
      const fields = await postFields(candidate.request());
      return (
        fields?.get('cmd') === 'save_setting' && fields.get('setting_id') === id
      );
    },
    {timeout: 8_000},
  );
  const [saved] = await Promise.all([
    response,
    row.getByTitle('Save', {exact: true}).click(),
  ]);
  if (!saved.ok()) {
    const message = action(await saved.text())?.message;
    throw new Error(`HTTP ${saved.status()}${message ? `: ${message}` : ''}`);
  }
  await expect(row.getByTitle('Save', {exact: true})).toHaveCount(0);
};

test.use({actionTimeout: 5_000});
test.skip(
  process.env.E2E_FILTER_DEFAULT_AUDIT !== '1',
  'Set E2E_FILTER_DEFAULT_AUDIT=1 to audit all live filter defaults.',
);

test('audits live default filters from save to destination and clear', async ({
  settingsPage: page,
}, testInfo) => {
  testInfo.setTimeout(480_000);
  const prefix = `e2e-default-${randomUUID().slice(0, 8)}`;
  const findings: AuditResult[] = [];
  const saved = new Map<FilterTitle, string>();
  const created = new Map<FilterTitle, string>();
  const verifiedDestinations = new Set<FilterTitle>();
  const cleared = new Set<FilterTitle>();
  const selectedRows = process.env.E2E_FILTER_DEFAULT_ROWS?.split(',').map(
    title => title.trim(),
  );
  const matrix = filters
    .map(([title, type, id], index) => ({
      title,
      type,
      id,
      name: `${prefix}-${index}`,
      rows: 101 + index,
    }))
    .filter(({title}) => !selectedRows || selectedRows.includes(title));
  expect(matrix, 'Selected filter defaults').not.toHaveLength(0);
  const runStage = async (
    filter: FilterTitle,
    stage: Stage,
    fn: () => Promise<unknown>,
  ) => {
    try {
      await fn();
      return true;
    } catch (error) {
      findings.push({filter, stage, result: errorSummary(error)});
      return false;
    }
  };

  const authenticated = page.waitForRequest((request: Request) =>
    commandIs(new URL(request.url()), 'get_settings'),
  );
  const [sessionRequest] = await Promise.all([
    authenticated,
    openSettings(page, 'Filters'),
  ]);
  const sessionUrl = new URL(sessionRequest.url());
  const token = sessionUrl.searchParams.get('token');
  const authorization = await sessionRequest.headerValue('authorization');
  const endpoint = new URL('/gmp', sessionUrl);
  const command = async (name: string, fields: Record<string, string>) =>
    page.request.post(endpoint.href, {
      headers: authorization ? {authorization} : undefined,
      multipart: {cmd: name, ...(token ? {token} : {}), ...fields},
      timeout: 8_000,
    });

  try {
    for (const row of matrix) {
      await runStage(row.title, 'Create', async () => {
        const response = await command('create_filter', {
          name: row.name,
          resource_type: row.type,
          term: `rows=${row.rows}`,
          comment: 'Playwright default filter audit',
        });
        const result = action(await response.text());
        if (!response.ok() || typeof result?.id !== 'string' || !result.id) {
          throw new Error(
            `HTTP ${response.status()}${result?.message ? `: ${result.message}` : ''}`,
          );
        }
        created.set(row.title, result.id);
      });
    }

    await reloadSettings(page);
    for (const row of matrix) {
      const filterId = created.get(row.title);
      if (!filterId) continue;
      const label = `${row.title} Filter`;
      const selected = await runStage(row.title, 'Dropdown', async () => {
        const editor = await editRow(page, label);
        await choose(page, editor.getByRole('combobox'), row.name);
      });
      if (
        selected &&
        (await runStage(row.title, 'Save', () =>
          saveSelection(page, label, row.id),
        ))
      ) {
        saved.set(row.title, filterId);
      } else {
        const cancel = rowByLabel(page, label).getByTitle('Cancel', {
          exact: true,
        });
        if (await cancel.isVisible()) {
          await page.keyboard.press('Escape');
          await cancel.click();
        }
      }
    }

    const reloaded = await reloadSettings(page);
    for (const row of matrix) {
      const filterId = saved.get(row.title);
      if (!filterId) continue;
      const label = `${row.title} Filter`;
      await runStage(row.title, 'Stored value', async () => {
        expect(
          reloaded.find(setting => setting['@_id'] === row.id)?.value,
        ).toBe(filterId);
      });
      await runStage(row.title, 'Settings reload', () =>
        expect(
          rowByLabel(page, label).getByRole('link', {
            name: row.name,
            exact: true,
          }),
        ).toHaveAttribute('href', `/filter/${filterId}`, {timeout: 3_000}),
      );
    }

    for (const row of matrix) {
      const filterId = saved.get(row.title);
      if (
        filterId &&
        (await runStage(row.title, 'Destination', () =>
          inspectDestination(page, row.title, filterId, row.rows, 'default'),
        ))
      ) {
        verifiedDestinations.add(row.title);
      }
    }

    await openSettings(page, 'Filters');
    for (const row of matrix) {
      if (!saved.has(row.title)) continue;
      const label = `${row.title} Filter`;
      if (
        await runStage(row.title, 'Clear', async () => {
          const editor = await editRow(page, label);
          await choose(page, editor.getByRole('combobox'), 'None');
          await saveSelection(page, label, row.id);
        })
      )
        cleared.add(row.title);
    }

    const afterClear = await reloadSettings(page);
    for (const row of matrix) {
      if (!cleared.has(row.title)) continue;
      await runStage(row.title, 'Clear persistence', async () => {
        expect(
          afterClear.find(setting => setting['@_id'] === row.id)?.value ?? '',
        ).toMatch(/^(?:0)?$/);
        await expect(
          rowByLabel(page, `${row.title} Filter`).getByRole('cell').nth(1),
        ).toHaveText('None');
      });
    }

    for (const row of matrix) {
      const filterId = saved.get(row.title);
      if (
        filterId &&
        cleared.has(row.title) &&
        verifiedDestinations.has(row.title)
      ) {
        await runStage(row.title, 'Destination after clear', () =>
          inspectDestination(page, row.title, filterId, row.rows, 'cleared'),
        );
      }
    }
  } finally {
    const results = matrix.map(({title}) => ({
      filter: title,
      failures: findings.filter(finding => finding.filter === title),
      verified:
        cleared.has(title) &&
        verifiedDestinations.has(title) &&
        !findings.some(finding => finding.filter === title),
    }));
    const report = testInfo.outputPath('live-filter-defaults.json');
    await mkdir(dirname(report), {recursive: true});
    await writeFile(report, JSON.stringify(results, null, 2));
    await testInfo.attach('live-filter-defaults', {
      path: report,
      contentType: 'application/json',
    });
    for (const [title, id] of created) {
      const deleted = await command('delete_filter', {filter_id: id})
        .then(response => response.status())
        .catch(() => 0);
      expect
        .soft(deleted, `Delete audit filter for ${title}`)
        .toBeGreaterThanOrEqual(200);
      expect
        .soft(deleted, `Delete audit filter for ${title}`)
        .toBeLessThan(300);
    }
  }

  expect(findings, 'Live filter default failures').toEqual([]);
});
