/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type Route} from '@playwright/test';
import {login, username} from 'e2e/credentials';
import {expect, test} from 'e2e/fixtures';

test('keeps the selected scheme across reload and sign-out', async ({page}) => {
  await page.emulateMedia({colorScheme: 'dark'});
  await page.goto('/login');

  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'light');

  await login(page);
  const themeSwitch = page.getByRole('button', {name: 'Switch color theme'});
  await themeSwitch.focus();
  await expect(themeSwitch).toBeFocused();
  await themeSwitch.press('Enter');
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark');

  await page.emulateMedia({media: 'print'});
  await expect(root).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(root).toHaveCSS('color-scheme', 'light');
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await page.emulateMedia({media: 'screen', colorScheme: 'light'});

  const entryUrl = await page
    .locator('script[type="module"][src]:not([src*="/@vite/client"])')
    .evaluate((script: HTMLScriptElement) => script.src);
  let entryRequested = false;
  const releaseEntry = Promise.withResolvers<void>();
  const holdEntry = async (route: Route) => {
    entryRequested = true;
    await releaseEntry.promise;
    await route.continue();
  };
  await page.route(entryUrl, holdEntry);
  try {
    await page.reload({waitUntil: 'commit'});
    await expect.poll(() => entryRequested).toBe(true);
    await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark');
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute(
      'content',
      'dark',
    );
    await expect(root).toHaveCSS('background-color', 'rgb(23, 23, 23)');
    await expect(root).toHaveCSS('color-scheme', 'dark');
    await expect(page.locator('body')).toHaveCSS(
      'background-color',
      'rgb(23, 23, 23)',
    );
    await expect(page.locator('#app')).toBeEmpty();
  } finally {
    releaseEntry.resolve();
    await page.unrouteAll({behavior: 'wait'});
  }
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await page.getByText(username as string, {exact: true}).hover();
  await page.getByText('Logout', {exact: true}).click();
  await expect(page).toHaveURL(/\/login(?:$|\?)/);
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await expect(themeSwitch).toHaveCount(0);

  await login(page);
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark');
});
