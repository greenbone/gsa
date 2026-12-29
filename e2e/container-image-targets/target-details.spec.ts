/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {expect, type Locator, test} from '@playwright/test';
import {login} from 'e2e/credentials';

const targetId = 'target-1';
const targetName = 'Registry fixture target';
const targetPath = `/oci-image-target/${targetId}`;
const listPath = '/oci-image-targets';
const taskId = 'container-task-1';
const taskXml = `<task id="${taskId}">
  <name>Container image scan</name><status>Done</status><usage_type>scan</usage_type>
  <oci_image_target id="${targetId}"><name>${targetName}</name></oci_image_target>
</task>`;
const references = Array.from({length: 6}, (_, i) =>
  i === 0
    ? `registry.example.com/long-tag:${'w'.repeat(128)}`
    : `registry.example.com/image-${i}@sha256:${'a'.repeat(64)}`,
);
const excludedImages = [
  `registry.example.com/excluded:${'w'.repeat(128)}`,
  'registry.example.com/another-exclusion:3',
];
const targetXml = `
  <oci_image_target id="${targetId}">
    <name>${targetName}</name>
    <image_references>${references.join(',')}</image_references>
    <exclude_images>${excludedImages.join(',')}</exclude_images>
    <user_tags><count>1</count><tag id="tag-1"><name>Environment</name><value>Staging</value></tag></user_tags>
  </oci_image_target>`;

const capabilities = [
  'get_oci_image_targets',
  'get_oci_image_target',
  'get_permissions',
  'get_settings',
  'get_filters',
  'get_tasks',
  'get_feeds',
];

const response = (command: string, body = '') =>
  `<${command}><${command}_response status="200" status_text="OK">${body}</${command}_response></${command}>`;

const expectWrappedText = async (item: Locator) => {
  await expect(item).toBeVisible();
  await expect
    .poll(() =>
      item.evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getClientRects().length;
      }),
    )
    .toBeGreaterThan(1);
};

test.use({reducedMotion: 'reduce'});

test.beforeEach(async ({page}) => {
  await page.route('**/config.js', route =>
    route.fulfill({
      contentType: 'text/javascript',
      body: "config = {apiServer: location.host + '/e2e-api'};",
    }),
  );
  await page.route('**/e2e-api/**', route => {
    const {pathname, searchParams} = new URL(route.request().url());
    const command = searchParams.get('cmd');
    let body;
    if (pathname.endsWith('/login')) {
      body =
        '<token>fixture-token</token><timezone>UTC</timezone><i18n>en</i18n><duration>3600</duration>';
    } else if (command === 'get_capabilities') {
      body = `<get_capabilities><help_response status="200" status_text="OK"><schema>${capabilities.map(name => `<command><name>${name}</name></command>`).join('')}</schema></help_response></get_capabilities>`;
    } else if (command === 'get_features') {
      body = response(
        command,
        '<feature enabled="1"><name>ENABLE_CONTAINER_SCANNING</name></feature>',
      );
    } else if (command === 'get_oci_image_targets') {
      body = response(
        command,
        `${targetXml}<oci_image_targets start="1" max="-1"/><oci_image_target_count>1<filtered>1</filtered><page>1</page></oci_image_target_count>`,
      );
    } else if (
      command === 'get_task' &&
      searchParams.get('task_id') === taskId
    ) {
      body = `<${command}><get_tasks_response status="200" status_text="OK">${taskXml}</get_tasks_response></${command}>`;
    } else if (command === 'get_oci_image_target') {
      if (searchParams.get('oci_image_target_id') !== targetId) {
        return route.fulfill({
          status: 404,
          body: 'Container image target not found',
        });
      }
      body = `<${command}><get_oci_image_targets_response status="200" status_text="OK">${targetXml}</get_oci_image_targets_response></${command}>`;
    } else if (
      command === 'get_permissions' &&
      searchParams.get('filter')?.includes(`resource_uuid=${taskId}`)
    ) {
      body = response(
        command,
        '<permissions start="1" max="-1"/><permission_count>0<filtered>0</filtered><page>0</page></permission_count>',
      );
    } else if (command === 'get_permissions') {
      expect(searchParams.get('filter')).toContain(`resource_uuid=${targetId}`);
      body = response(
        command,
        `
        <permission id="permission-1">
          <name>get_oci_image_targets</name>
          <resource id="${targetId}"><type>oci_image_target</type><name>${targetName}</name></resource>
          <subject id="user-1"><type>user</type><name>Registry reader</name></subject>
        </permission>
        <permissions start="1" max="-1"/><permission_count>1<filtered>1</filtered><page>1</page></permission_count>
      `,
      );
    } else if (command === 'get_setting') {
      body = response('get_settings');
    } else if (command === 'get_aggregate') {
      body =
        '<get_aggregate><get_aggregates_response status="200"><aggregate/></get_aggregates_response></get_aggregate>';
    } else if (command) {
      body = response(command);
    } else {
      body = '<action_result><message>3600</message></action_result>';
    }
    return route.fulfill({
      contentType: 'application/xml',
      body: `<envelope>${body}</envelope>`,
    });
  });
  await login(page, {username: 'fixture-user', password: 'fixture-password'});
});

test('opens the linked container image target from task details', async ({
  page,
}) => {
  await page.goto(`/task/${taskId}`);
  await page.getByRole('link', {name: targetName, exact: true}).click();
  await expect(page).toHaveURL(new RegExp(`${targetPath}$`));
  await expect(
    page.getByRole('row', {name: /^Image References/}).getByRole('listitem'),
  ).toHaveText(references);
});

test('opens a target preview and navigates to its details from the magnifier', async ({
  page,
}) => {
  await page.setViewportSize({width: 900, height: 1000});
  await page.goto(listPath);
  const targetRow = page
    .getByRole('row')
    .filter({has: page.getByRole('link', {name: targetName, exact: true})});
  await expect(targetRow.getByRole('listitem')).toHaveText(references);
  await expectWrappedText(targetRow.getByRole('listitem').first());
  await expect(
    page.getByRole('columnheader', {name: 'Actions'}),
  ).toBeInViewport({ratio: 1});

  const detailsReferences = page
    .getByRole('cell', {name: 'Image References', exact: true})
    .locator('..')
    .getByRole('listitem');
  const detailsExclusions = page
    .getByRole('cell', {name: 'Exclude Images', exact: true})
    .locator('..')
    .getByRole('listitem');
  const toggle = page.getByRole('button', {
    name: `Show preview for ${targetName}`,
  });
  await toggle.click();
  await expect(detailsReferences).toHaveText(references);
  await expect(detailsExclusions).toHaveText(excludedImages);
  await expectWrappedText(detailsReferences.first());
  await expectWrappedText(detailsExclusions.first());
  await expect(page.getByRole('cell', {name: /Reverse Lookup/})).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${listPath}$`));

  const collapse = page.getByRole('button', {
    name: `Hide preview for ${targetName}`,
  });
  await collapse.click();
  await expect(detailsExclusions).toHaveCount(0);
  await toggle.click();

  const detailRequest = page.waitForRequest(request => {
    const {searchParams} = new URL(request.url());
    return searchParams.get('cmd') === 'get_oci_image_target';
  });
  await page.getByTitle('Open all details').click();
  const {searchParams} = new URL((await detailRequest).url());
  expect(searchParams.get('oci_image_target_id')).toBe(targetId);
  await expect(page).toHaveURL(new RegExp(`${targetPath}$`));
  await expect(
    page.getByText(`Container Image Target: ${targetName}`),
  ).toBeVisible();
  await expect(detailsReferences).toHaveText(references);
  await expect(detailsExclusions).toHaveText(excludedImages);
  await expectWrappedText(detailsReferences.first());
  await expectWrappedText(detailsExclusions.first());
  await expect(page.getByRole('cell', {name: /Reverse Lookup/})).toHaveCount(0);

  await expect(page.getByRole('tab', {name: 'Information'})).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('tab', {name: 'User Tags (1)'}).click();
  await expect(page.getByText('Staging', {exact: true})).toBeVisible();
  await page.getByRole('tab', {name: 'Permissions (1)'}).click();
  await expect(page.getByText('Registry reader', {exact: true})).toBeVisible();

  await page.getByTestId('list-link-icon').click();
  await expect(toggle).toBeVisible();
  await page.getByRole('link', {name: targetName, exact: true}).click();
  await expect(page).toHaveURL(new RegExp(`${targetPath}$`));
  await page
    .getByRole('link', {name: 'Container Image Targets', exact: true})
    .filter({hasText: 'Container Image Targets'})
    .click();
  await expect(page).toHaveURL(new RegExp(`${listPath}$`));
});

test('shows the standard error when a target details URL no longer exists', async ({
  page,
}) => {
  await page.goto('/oci-image-target/deleted-target');
  await expect(
    page.getByText(/you were looking for could not be found\./),
  ).toBeVisible();
});
