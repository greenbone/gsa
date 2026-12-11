/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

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
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await page.emulateMedia({media: 'screen'});

  await page.reload();
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await page.getByText(username as string, {exact: true}).hover();
  await page.getByText('Logout', {exact: true}).click();
  await expect(page).toHaveURL(/\/login(?:$|\?)/);
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await expect(themeSwitch).toHaveCount(0);

  await login(page);
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark');
});
