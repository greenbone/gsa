/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {expect, test} from '@playwright/test';

const originalJwt = 'test-jwt';
const updatedJwt = 'refreshed-test-jwt';
const secondUpdatedJwt = 'second-refreshed-test-jwt';

const commandResponses: Record<string, string> = {
  get_capabilities:
    '<get_capabilities><help_response status="200"><schema><command><name>get_tasks</name></command></schema></help_response></get_capabilities>',
  get_tasks:
    '<get_tasks><get_tasks_response status="200"><tasks start="1" max="-1"/><task_count>0<filtered>0</filtered><page>0</page></task_count></get_tasks_response></get_tasks>',
};

test('serializes token renewal across tabs without Web Locks', async ({
  context,
  page,
}) => {
  const expiration = Math.floor(Date.now() / 1000) + 3600;
  await context.addInitScript(
    ({expiration, originalJwt}) => {
      Object.defineProperty(navigator, 'locks', {value: undefined});
      if (localStorage.getItem('jwt') === null) {
        localStorage.setItem('jwt', originalJwt);
        localStorage.setItem('token', 'test-session');
        localStorage.setItem('username', 'test-user');
        localStorage.setItem('locale', 'en');
        localStorage.setItem(
          'sessionTimeout',
          new Date(expiration * 1000).toISOString(),
        );
      }
    },
    {expiration, originalJwt},
  );
  await context.route('**/config.js', route =>
    route.fulfill({
      contentType: 'text/javascript',
      body: "config = {apiServer: location.host + '/e2e-api'};",
    }),
  );

  const responseGate = Promise.withResolvers<void>();
  const refreshRequests: {authorization: string; renew: string | null}[] = [];
  const firstRenewal = {authorization: `Bearer ${originalJwt}`, renew: '1'};
  const secondRenewal = {authorization: `Bearer ${updatedJwt}`, renew: '1'};
  await context.route('**/e2e-api/**', async route => {
    const request = route.request();
    const {pathname, searchParams} = new URL(request.url());
    if (pathname === '/e2e-api/refresh_token') {
      const jwt = refreshRequests.length === 0 ? updatedJwt : secondUpdatedJwt;
      refreshRequests.push({
        authorization: request.headers().authorization,
        renew: searchParams.get('renew'),
      });
      await responseGate.promise;
      return route.fulfill({
        contentType: 'application/xml',
        body: `<envelope><jwt>${jwt}</jwt><refresh_token_expiration_time>${expiration + 60}</refresh_token_expiration_time></envelope>`,
      });
    }

    const command = searchParams.get('cmd') ?? '';
    const response =
      commandResponses[command] ??
      `<${command || 'result'}><${command || 'result'}_response status="200"/></${command || 'result'}>`;
    return route.fulfill({
      contentType: 'application/xml',
      body: `<envelope>${response}</envelope>`,
    });
  });

  try {
    await page.goto('/tasks');
    await expect.poll(() => refreshRequests).toEqual([firstRenewal]);
    const secondTab = await context.newPage();
    const secondTabTasks = secondTab.waitForResponse(
      response =>
        new URL(response.url()).searchParams.get('cmd') === 'get_tasks',
    );
    await secondTab.goto('/tasks');
    await secondTabTasks;
    await expect(secondTab.getByTitle('Renew session timeout')).toBeVisible();
    expect(await secondTab.evaluate(() => Boolean(navigator.locks))).toBe(
      false,
    );
    expect(refreshRequests).toEqual([firstRenewal]);

    responseGate.resolve();
    await expect
      .poll(() => secondTab.evaluate(() => localStorage.getItem('jwt')))
      .toBe(secondUpdatedJwt);
    await expect(page.getByTitle('Renew session timeout')).toBeVisible();
    await expect(secondTab.getByTitle('Renew session timeout')).toBeVisible();
    expect(refreshRequests).toEqual([firstRenewal, secondRenewal]);
  } finally {
    responseGate.resolve();
  }
});
