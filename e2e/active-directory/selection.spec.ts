/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  AD_ACCOUNTING,
  AD_CLIENTS,
  AD_SOURCE,
  AD_OTHER_SOURCE,
  activeDirectoryMockResponse,
} from '../../src/gmp/commands/fixtures/active-directory';
import {expect, loginWithDirectoryFixtures, test} from './directory-fixtures';

test.use({viewport: {width: 1280, height: 900}});

test('loads orphan results only as directory branches open', async ({page}) => {
  const listings: {baseDn: string | null; scope: string | null}[] = [];
  page.on('request', request => {
    const {searchParams} = new URL(request.url());
    if (searchParams.get('cmd') === 'get_active_directory_objects') {
      listings.push({
        baseDn: searchParams.get('base_dn'),
        scope: searchParams.get('scope'),
      });
    }
  });
  await loginWithDirectoryFixtures(page);
  await page.goto(`/active-directory/discovery/${AD_SOURCE}`);
  const clients = page.getByRole('button', {name: 'Expand Clients'});
  await expect(clients).toBeVisible();
  const filter = page.getByRole('checkbox', {
    name: 'Show only computers without an AD scan target',
  });
  await filter.check();
  await expect(clients).toHaveAttribute('aria-expanded', 'false');
  expect(listings).toEqual([{baseDn: null, scope: 'onelevel'}]);

  await clients.click();
  const accounting = page.getByRole('button', {name: 'Expand Accounting'});
  await expect(accounting).toHaveAttribute('aria-expanded', 'false');
  const unmatched = page.getByRole('checkbox', {name: 'pc-042.domain.local'});
  const matched = page.getByRole('checkbox', {name: 'pc-043.domain.local'});
  await expect(unmatched).toHaveCount(0);
  await accounting.click();
  await expect(unmatched).toBeVisible();
  await expect(matched).toHaveCount(0);
  await unmatched.check();
  await filter.uncheck();
  await expect(matched).toBeVisible();
  await expect(unmatched).toBeChecked();
  expect(listings).toEqual([
    {baseDn: null, scope: 'onelevel'},
    {baseDn: AD_CLIENTS, scope: 'onelevel'},
    {baseDn: AD_ACCOUNTING, scope: 'onelevel'},
  ]);
});

test('refreshes computers without an AD scan target after saving a target', async ({
  page,
}) => {
  let saved = false;
  await page.route('**/e2e-api/gmp**', async route => {
    const request = route.request();
    const {searchParams} = new URL(request.url());
    if (
      request.method() === 'GET' &&
      searchParams.get('cmd') === 'get_active_directory_objects'
    ) {
      let body = activeDirectoryMockResponse(searchParams);
      if (saved && body) {
        body = body.replace(
          /(<object type="computer"><name>fs-01\.domain\.local<\/name>[\s\S]*?<targets>)[\s\S]*?(<\/targets>)/,
          '$1<target id="fixture-target"><name>Fixture AD target</name></target>$2',
        );
      }
      return route.fulfill({
        contentType: 'application/xml',
        body: body ?? '<envelope/>',
      });
    }

    const body = request.postData();
    if (
      request.method() !== 'POST' ||
      !body?.includes('\r\ncreate_target\r\n')
    ) {
      return route.fallback();
    }
    const fields = await new Response(body, {
      headers: request.headers(),
    }).formData();
    expect(fields.get('source')).toBe('active_directory');
    expect(fields.get('hosts')).toBe('fs-01.domain.local');
    saved = true;
    return route.fulfill({
      contentType: 'application/xml',
      body: '<envelope><action_result><id>42</id><action>create_target</action><message>OK</message></action_result></envelope>',
    });
  });

  await loginWithDirectoryFixtures(page);
  await page.goto(`/active-directory/discovery/${AD_SOURCE}`);
  const filter = page.getByRole('checkbox', {
    name: 'Show only computers without an AD scan target',
  });
  await filter.check();
  const addedComputer = page.getByRole('checkbox', {
    name: 'fs-01.domain.local',
  });
  await addedComputer.check();
  const summary = page.getByRole('group', {name: 'Discovery summary'});
  const available = summary.locator('[data-metric="available"]');
  await expect(available.getByRole('definition')).toHaveText(/^2/);
  await expect(
    available.getByText('All matches can be selected'),
  ).toBeVisible();
  await page.getByRole('button', {name: 'Add hosts to new target'}).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('[name="name"]').fill('Fixture AD target');
  await dialog.getByRole('button', {name: 'Save', exact: true}).click();

  await expect(dialog).toHaveCount(0);
  await expect(filter).toBeChecked();
  await expect(available.getByRole('definition')).toHaveText(/^1/);
  await expect(
    available.getByText('All matches can be selected'),
  ).toBeVisible();
  await expect(addedComputer).toHaveCount(0);
  await expect(
    page.getByRole('checkbox', {name: 'fs-02.domain.local'}),
  ).toBeVisible();
});

test('transfers computers selected across filter states to New Target', async ({
  page,
}) => {
  await loginWithDirectoryFixtures(page);
  await page.goto(`/active-directory/discovery/${AD_SOURCE}`);
  await page.getByRole('button', {name: 'Expand Clients'}).click();
  await page.getByRole('button', {name: 'Expand Accounting'}).click();
  await page.getByRole('checkbox', {name: 'pc-043.domain.local'}).check();
  const treeComputer = page.getByRole('checkbox', {name: 'fs-01.domain.local'});
  await treeComputer.check();
  const filter = page.getByRole('checkbox', {
    name: 'Show only computers without an AD scan target',
  });
  await filter.check();
  const summary = page.getByRole('group', {name: 'Discovery summary'});
  const selectable = summary
    .locator('[data-metric="available"]')
    .getByText('4 matches can be selected', {exact: true});
  await expect(summary.getByRole('term')).toHaveCount(5);
  await expect(selectable).toBeVisible();
  await expect(
    page
      .getByText('Scan targets', {exact: true})
      .filter({visible: true})
      .first(),
  ).toBeVisible();
  const viewport = page.viewportSize();
  await page.setViewportSize({width: 600, height: 900});
  await expect(selectable).toBeVisible();
  await expect(
    page.getByRole('checkbox', {name: 'Show containers'}),
  ).toBeVisible();
  for (const [label, helpLabel] of [
    [
      'Show only computers without an AD scan target',
      'About computers without an AD scan target',
    ],
    [
      'Show disabled Active Directory objects',
      'About disabled Active Directory objects',
    ],
  ]) {
    const tip = page.getByRole('region', {name: helpLabel});
    await expect(tip).toBeVisible();
    await expect(
      tip.locator('..').getByRole('checkbox', {name: label}),
    ).toBeVisible();
  }
  await expect(summary.getByRole('term')).toHaveCount(5);
  await expect(
    page.getByRole('checkbox', {name: 'pc-043.domain.local'}),
  ).toHaveCount(0);
  if (viewport) await page.setViewportSize(viewport);
  await expect(
    page.getByRole('checkbox', {name: 'no-hostname.domain.local'}),
  ).toBeDisabled();
  await expect(page.getByText('2 hosts selected')).toBeVisible();
  await page.getByRole('checkbox', {name: 'Accounting', exact: true}).check();
  await expect(page.getByText('4 hosts selected')).toBeVisible();
  await filter.uncheck();
  await expect(summary.getByRole('term')).toHaveCount(5);
  await expect(treeComputer).toBeChecked();
  await treeComputer.uncheck();
  await expect(page.getByText('3 hosts selected')).toBeVisible();
  await page.getByRole('button', {name: 'Add hosts to new target'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('New Target');
  await expect(dialog.locator('[name="hosts"]')).toHaveValue(
    'pc-043.domain.local,pc-042.domain.local,pc-legacy.domain.local',
  );
});

test('selects AD computers and transfers them to a new target without saving', async ({
  page,
}, testInfo) => {
  let discoveryCalls = 0;
  page.on('request', request => {
    if (request.url().includes('cmd=get_active_directory_objects'))
      discoveryCalls += 1;
  });
  await loginWithDirectoryFixtures(page);
  await page.goto('/active-directory');
  await expect(
    page.getByRole('table', {name: 'Active Directory connections'}),
  ).toBeVisible();
  const manualLink = page.locator(
    'a[data-testid="manual-link"][href$="/scanning.html#managing-credentials"]',
  );
  await expect(manualLink).toHaveAttribute(
    'href',
    /\/scanning\.html#managing-credentials$/,
  );
  await expect(manualLink).toHaveAttribute('target', '_blank');
  await expect(manualLink).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(manualLink.getByTestId('help-icon')).toHaveAttribute(
    'title',
    'Help: Active Directory',
  );

  await page.getByTestId('powerfilter-text').fill('site 01');
  await page.getByTitle('Update Filter').click();
  await expect(
    page.getByRole('link', {
      name: 'Open directory: AD Site 01',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', {
      name: 'Open directory: AD Administration (dc01.domain.local)',
    }),
  ).toHaveCount(0);
  await page.getByTitle('Reset to Default Filter').click();
  await expect(
    page.getByRole('link', {
      name: 'Open directory: AD Administration (dc01.domain.local)',
    }),
  ).toBeVisible();

  await page
    .getByRole('button', {
      name: 'Show preview for AD Administration (dc01.domain.local)',
    })
    .click();
  await expect(page.getByText('Bind DN', {exact: true})).toBeVisible();
  await expect(page).toHaveURL(/\/active-directory$/);
  await page
    .getByRole('button', {
      name: 'Hide preview for AD Administration (dc01.domain.local)',
    })
    .click();
  await expect(page.getByText('Bind DN', {exact: true})).toHaveCount(0);
  expect(discoveryCalls).toBe(0);
  await page.screenshot({path: testInfo.outputPath('connections.png')});
  await page
    .getByRole('link', {
      name: 'Open directory: AD Administration (dc01.domain.local)',
    })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/active-directory/discovery/${AD_SOURCE}$`),
  );
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByText('dc01.domain.local:636', {exact: false}),
  ).toBeVisible();
  // Selecting a branch uses the currently loaded directory listing.
  await page.getByRole('checkbox', {name: 'Clients', exact: true}).click();
  const apply = page.getByRole('button', {name: 'Add hosts to new target'});
  await expect(apply).toBeEnabled();
  await expect(page.getByText('5 hosts selected', {exact: true})).toBeVisible();
  const clientsToggle = page.getByRole('button', {
    name: /^(Expand|Collapse) Clients$/,
  });
  const accountingToggle = page.getByRole('button', {
    name: /^(Expand|Collapse) Accounting$/,
  });
  const clientsLeft = await clientsToggle.evaluate(
    button => button.getBoundingClientRect().left,
  );
  await clientsToggle.click();
  const accountingLeft = await accountingToggle.evaluate(
    button => button.getBoundingClientRect().left,
  );
  expect(accountingLeft - clientsLeft).toBeGreaterThanOrEqual(20);
  await accountingToggle.click();
  await expect(
    page.getByRole('checkbox', {name: 'pc-043.domain.local'}),
  ).toBeChecked();
  expect(
    await clientsToggle.evaluate(button => button.getBoundingClientRect().left),
  ).toBeCloseTo(clientsLeft);
  expect(
    await accountingToggle.evaluate(
      button => button.getBoundingClientRect().left,
    ),
  ).toBeCloseTo(accountingLeft);
  await clientsToggle.scrollIntoViewIfNeeded();
  await page.screenshot({path: testInfo.outputPath('nested-groups.png')});
  await expect(
    page.getByRole('checkbox', {name: 'pc-legacy.domain.local'}),
  ).toBeChecked();

  const computerToggle = page.getByRole('button', {
    name: 'Computer details for pc-043.domain.local',
  });
  const computerSelection = page.getByRole('checkbox', {
    name: 'pc-043.domain.local',
  });
  await computerSelection.focus();
  await computerSelection.press('Space');
  await expect(computerSelection).not.toBeChecked();
  await expect(computerToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(
    page.getByRole('button', {name: 'Collapse Accounting'}),
  ).toHaveAttribute('aria-expanded', 'true');
  await computerSelection.press('Space');
  await expect(computerSelection).toBeChecked();
  await computerToggle.focus();
  await computerToggle.press('Enter');
  await expect(computerToggle).toHaveAttribute('aria-expanded', 'true');
  const assignments = page.getByRole('table', {
    name: 'Existing scan-target assignments',
  });
  await expect(assignments).toBeVisible();
  await expect(assignments.getByRole('columnheader').first()).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );
  const boxes = await Promise.all(
    ['Clients', 'Accounting', 'pc-043.domain.local'].map(name =>
      page.getByRole('checkbox', {name, exact: true}).boundingBox(),
    ),
  );
  expect(boxes.every(box => box !== null)).toBe(true);
  expect(
    Math.max(...boxes.flatMap(box => (box ? [box.x] : []))) -
      Math.min(...boxes.flatMap(box => (box ? [box.x] : []))),
  ).toBeLessThanOrEqual(1);
  const directory = page.getByRole('region', {
    name: 'Directory objects',
    exact: true,
  });
  const selectionBar = page.getByRole('group', {name: 'Selected hosts'});
  const siteFooter = page.locator('main > footer');
  const expectDiscoveryRegionsInOrder = async () => {
    const [tree, action, footer] = await Promise.all([
      directory.boundingBox(),
      selectionBar.boundingBox(),
      siteFooter.boundingBox(),
    ]);
    if (!tree || !action || !footer) {
      throw new Error(
        'The directory, selection bar, and site footer must render',
      );
    }
    expect(tree.y + tree.height).toBeLessThanOrEqual(action.y + 1);
    expect(action.y + action.height).toBeLessThanOrEqual(footer.y + 1);
  };
  await assignments.scrollIntoViewIfNeeded();
  await expectDiscoveryRegionsInOrder();
  await expect(apply).toBeInViewport();
  await page.screenshot({path: testInfo.outputPath('accordion-details.png')});
  const viewport = page.viewportSize();
  await page.setViewportSize({width: 1000, height: 900});
  await assignments.scrollIntoViewIfNeeded();
  await expect(
    assignments.getByRole('columnheader', {name: 'Scan config'}),
  ).toBeVisible();
  expect(
    await assignments.evaluate(table => {
      const container = table.parentElement;
      if (!container)
        throw new Error('Assignment table must have a scroll container');
      const bounds = container.getBoundingClientRect();
      return bounds.left >= 0 && bounds.right <= window.innerWidth;
    }),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('standard-details-narrow.png'),
  });
  await expectDiscoveryRegionsInOrder();
  await page.setViewportSize({width: 640, height: 900});
  await apply.scrollIntoViewIfNeeded();
  await expectDiscoveryRegionsInOrder();
  await expect(apply).toBeInViewport();
  expect(
    await apply.evaluate(button => {
      const bar = button.parentElement;
      if (!bar) return false;
      const style = getComputedStyle(bar);
      const available =
        bar.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      return Math.abs(button.getBoundingClientRect().width - available) <= 1;
    }),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('discovery-action-640.png'),
  });
  if (viewport) await page.setViewportSize(viewport);
  await computerToggle.press('Space');
  await expect(assignments).toHaveCount(0);

  await page.screenshot({path: testInfo.outputPath('directory-browser.png')});
  await apply.click();
  const target = page.getByRole('dialog');
  await expect(target).toContainText('New Target');
  expect(
    (await target.locator('[name="hosts"]').inputValue()).split(',').sort(),
  ).toEqual([
    'fs-01.domain.local',
    'fs-02.domain.local',
    'pc-042.domain.local',
    'pc-043.domain.local',
    'pc-legacy.domain.local',
  ]);
  await target.getByTestId('dialog-close-button').click();
  await expect(apply).toBeEnabled();

  await page.goBack();
  await page
    .getByRole('link', {
      name: 'Open directory: AD Engineering (dc02.domain.local)',
    })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/active-directory/discovery/${AD_OTHER_SOURCE}$`),
  );
  await expect(
    page.getByRole('button', {name: 'Add hosts to new target'}),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', {name: 'Expand Clients'}),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', {name: 'Expand Clients'}),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {name: 'Add hosts to new target'}),
  ).toBeDisabled();
  await page.goBack();
  await expect(
    page.getByRole('table', {name: 'Active Directory connections'}),
  ).toBeVisible();
  await page
    .getByRole('link', {
      name: 'Open directory: AD Administration (dc01.domain.local)',
    })
    .click();
  await expect(
    page.getByRole('button', {name: 'Add hosts to new target'}),
  ).toBeDisabled();
});
