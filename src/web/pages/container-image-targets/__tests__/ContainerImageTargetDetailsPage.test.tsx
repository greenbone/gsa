/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {expect, test, testing} from '@gsa/testing';
import {fireEvent, rendererWith, screen, within} from 'web/testing';
import {Route, Routes} from 'react-router';
import CollectionCounts from 'gmp/collection/collection-counts';
import QueryFilter from 'gmp/models/filter/query-filter';
import Model from 'gmp/models/model';
import OciImageTarget from 'gmp/models/oci-image-target';
import Permission from 'gmp/models/permission';
import UserTag from 'gmp/models/user-tag';
import {createSession} from 'gmp/testing';
import ContainerImageTargetDetailsPage from 'web/pages/container-image-targets/ContainerImageTargetDetailsPage';
import {ROUTES} from 'web/route-paths';

const renderPage = (get: ReturnType<typeof testing.fn>) => {
  const permissions = testing.fn().mockResolvedValue({
    data: [
      new Permission({
        id: 'permission-1',
        name: 'get_oci_image_targets',
        subject: Model.fromElement(
          {_id: 'user-1', name: 'Registry reader'},
          'user',
        ),
      }),
    ],
    meta: {filter: QueryFilter.fromString(), counts: new CollectionCounts()},
  });
  const {render} = rendererWith({
    capabilities: true,
    gmp: {
      session: createSession({token: 'test-token', username: 'admin'}),
      settings: {reloadInterval: -1},
      ociimagetarget: {get},
      permissions: {get: permissions},
    },
    route: ROUTES.containerImageTarget.url('target-1'),
  });
  render(
    <Routes>
      <Route
        element={<ContainerImageTargetDetailsPage />}
        path={ROUTES.containerImageTarget.path}
      />
    </Routes>,
  );
  return permissions;
};

test('should load and display the target identified by the URL', async () => {
  const reference = `registry.example.com/repo@${'sha256:' + 'a'.repeat(64)}`;
  const imageReferences = Array.from({length: 6}, (_, i) =>
    reference.replace('/repo@', `/repo-${i}@`),
  );
  const target = new OciImageTarget({
    id: 'target-1',
    name: 'Registry target',
    imageReferences,
    excludeImages: ['registry.example.com/excluded:2'],
    credential: new Model({id: 'credential-1', name: 'Registry credentials'}),
    reverseLookupOnly: true,
    reverseLookupUnify: false,
    userTags: [
      new UserTag({id: 'tag-1', name: 'Environment', value: 'Staging'}),
    ],
  });
  const get = testing.fn().mockResolvedValue({data: target});
  const getPermissions = renderPage(get);

  expect(
    await screen.findByText('Container Image Target: Registry target'),
  ).toBeVisible();
  expect(get).toHaveBeenCalledWith({id: 'target-1'});
  expect(screen.getTab('Information')).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText(imageReferences.join(', '))).toBeVisible();
  expect(screen.getByText('registry.example.com/excluded:2')).toBeVisible();
  expect(
    screen.getByRole('link', {name: 'Registry credentials'}),
  ).toHaveAttribute('href', '/credential/credential-1');
  expect(
    within(
      screen.getByRole('row', {name: 'Reverse Lookup Only Yes'}),
    ).getByText('Yes'),
  ).toBeVisible();
  expect(
    within(
      screen.getByRole('row', {name: 'Reverse Lookup Unify No'}),
    ).getByText('No'),
  ).toBeVisible();
  expect(screen.getByTestId('list-link-icon')).toHaveAttribute(
    'href',
    ROUTES.ociImageTargets.url,
  );

  fireEvent.click(screen.getTab('User Tags (1)'));
  expect(screen.getByText('Environment')).toBeVisible();
  expect(screen.getByText('Staging')).toBeVisible();
  fireEvent.click(await screen.findByRole('tab', {name: 'Permissions (1)'}));
  expect(screen.getByText('Registry reader')).toBeVisible();
  expect(getPermissions).toHaveBeenCalledWith({
    filter: QueryFilter.fromString('resource_uuid=target-1').all(),
  });
});

test('should show the standard not-found error for a missing target', async () => {
  const get = testing
    .fn()
    .mockRejectedValue(
      Object.assign(new Error('Target missing'), {status: 404}),
    );
  renderPage(get);

  expect(
    await screen.findByText(/you were looking for could not be found\./),
  ).toBeVisible();
});
