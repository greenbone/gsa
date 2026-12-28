/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {expect, test, testing} from '@gsa/testing';
import {
  fireEvent,
  getSelectItemElementsForSelect,
  rendererWith,
  screen,
  waitFor,
  within,
} from 'web/testing';
import {focusManager} from '@tanstack/react-query';
import {Route, Routes} from 'react-router';
import Capabilities from 'gmp/capabilities/capabilities';
import EverythingCapabilities from 'gmp/capabilities/everything';
import CollectionCounts from 'gmp/collection/collection-counts';
import QueryFilter from 'gmp/models/filter/query-filter';
import Model from 'gmp/models/model';
import OciImageTarget from 'gmp/models/oci-image-target';
import Permission from 'gmp/models/permission';
import UserTag from 'gmp/models/user-tag';
import {createSession} from 'gmp/testing';
import ContainerImageTargetDetailsPage from 'web/pages/container-image-targets/ContainerImageTargetDetailsPage';
import {ROUTES} from 'web/route-paths';

const renderPage = (
  get: ReturnType<typeof testing.fn>,
  capabilities: true | Capabilities = true,
  permissions = testing.fn().mockResolvedValue({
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
  }),
) => {
  const ociimagetarget = {
    get,
    create: testing.fn().mockResolvedValue({data: {id: 'created-target'}}),
    clone: testing.fn().mockResolvedValue({data: {id: 'cloned-target'}}),
    save: testing.fn().mockResolvedValue(undefined),
    delete: testing.fn().mockResolvedValue(undefined),
    export: testing.fn().mockResolvedValue({data: '<oci_image_target/>'}),
  };
  const {render} = rendererWith({
    capabilities,
    gmp: {
      session: createSession({token: 'test-token', username: 'admin'}),
      settings: {reloadInterval: -1},
      ociimagetarget,
      credentials: {getAll: testing.fn().mockResolvedValue({data: []})},
      user: {
        getSetting: testing.fn().mockResolvedValue({data: {value: '%T-%U'}}),
      },
      permissions: {get: permissions},
      groups: {getAll: testing.fn().mockResolvedValue({data: []})},
      roles: {getAll: testing.fn().mockResolvedValue({data: []})},
      users: {getAll: testing.fn().mockResolvedValue({data: []})},
    },
    route: ROUTES.containerImageTarget.url('target-1'),
  });
  render(
    <Routes>
      <Route
        element={<ContainerImageTargetDetailsPage />}
        path={ROUTES.containerImageTarget.path}
      />
      <Route
        element={<div>Container image target list</div>}
        path={ROUTES.ociImageTargets.path}
      />
    </Routes>,
  );
  return {permissions, ociimagetarget};
};

test('should load and display the target identified by the URL', async () => {
  const name = `Build & Release ${'a'.repeat(90)}`;
  const comment = 'Images from the staging registry';
  const reference = `registry.example.com/repo@${'sha256:' + 'a'.repeat(64)}`;
  const imageReferences = Array.from({length: 6}, (_, i) =>
    reference.replace('/repo@', `/repo-${i}@`),
  );
  const target = new OciImageTarget({
    id: 'target-1',
    name,
    comment,
    imageReferences,
    excludeImages: [
      'registry.example.com/excluded:2',
      'registry.example.com/another-exclusion:3',
    ],
    credential: new Model({id: 'credential-1', name: 'Registry credentials'}),
    userTags: [
      new UserTag({id: 'tag-1', name: 'Environment', value: 'Staging'}),
    ],
  });
  const get = testing.fn().mockResolvedValue({data: target});
  const {permissions: getPermissions} = renderPage(get);

  expect(await screen.findByRole('cell', {name})).toBeVisible();
  expect(screen.getByRole('cell', {name: comment})).toBeVisible();
  expect(get).toHaveBeenCalledWith({id: 'target-1'});
  expect(document.title).toContain(`Container Image Target: ${name}`);
  expect(screen.getTab('Information')).toHaveAttribute('aria-selected', 'true');
  for (const [label, items] of [
    ['Image References', imageReferences],
    ['Exclude Images', target.excludeImages],
  ] as const) {
    const row = screen.getByRole('row', {name: new RegExp(`^${label}`)});
    expect(
      within(row)
        .getAllByRole('listitem')
        .map(item => item.textContent),
    ).toEqual(items);
  }
  expect(
    screen.getByRole('link', {name: 'Registry credentials'}),
  ).toHaveAttribute('href', '/credential/credential-1');
  expect(
    screen.queryByRole('cell', {name: /Reverse Lookup/}),
  ).not.toBeInTheDocument();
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

const makeToolbarTarget = (id = 'target-1') =>
  new OciImageTarget({
    id,
    name: 'Registry target',
    imageReferences: ['registry.example.com/image:1'],
    writable: 1,
    userCapabilities: new EverythingCapabilities(),
  });

const toolbarTarget = makeToolbarTarget();

test('should display an empty comment field when the target has no comment', async () => {
  const get = testing.fn().mockResolvedValue({data: toolbarTarget});
  renderPage(get);

  const commentRow = await screen.findByRole('row', {name: 'Comment'});
  expect(within(commentRow).getByRole('cell', {name: ''}).textContent).toBe('');
});

const emptyPermissionsResponse = {
  data: [],
  meta: {filter: QueryFilter.fromString(), counts: new CollectionCounts()},
};

test('should show loading until an empty permissions response succeeds', async () => {
  const pending = Promise.withResolvers<typeof emptyPermissionsResponse>();
  const get = testing.fn().mockResolvedValue({data: toolbarTarget});
  const permissions = testing.fn().mockReturnValue(pending.promise);
  renderPage(get, true, permissions);

  await screen.findByText('Container Image Target: Registry target');
  fireEvent.click(screen.getTab('Permissions'));
  expect(
    screen.getByRole('status', {name: 'Loading permissions...'}),
  ).toBeVisible();
  expect(
    screen.queryByText('No permissions available'),
  ).not.toBeInTheDocument();

  pending.resolve(emptyPermissionsResponse);
  expect(await screen.findByText('No permissions available')).toBeVisible();
  expect(screen.getTab('Permissions (0)')).toBeVisible();
});

test('should show a permissions error and retry without reloading the target', async () => {
  const retry = Promise.withResolvers<typeof emptyPermissionsResponse>();
  const get = testing.fn().mockResolvedValue({data: toolbarTarget});
  const permissions = testing
    .fn()
    .mockRejectedValueOnce(new Error('Permission request failed'))
    .mockReturnValue(retry.promise);
  renderPage(get, true, permissions);

  await screen.findByText('Container Image Target: Registry target');
  fireEvent.click(screen.getTab('Permissions'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load permissions.',
  );
  expect(
    screen.queryByText('No permissions available'),
  ).not.toBeInTheDocument();

  fireEvent.click(screen.getTab('Information'));
  expect(screen.getByText('registry.example.com/image:1')).toBeVisible();
  fireEvent.click(screen.getTab('Permissions'));
  fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
  await waitFor(() => {
    expect(permissions).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', {name: 'Retry'})).toBeDisabled();
  });

  retry.resolve(emptyPermissionsResponse);
  expect(await screen.findByText('No permissions available')).toBeVisible();
  expect(screen.getTab('Permissions (0)')).toBeVisible();
  expect(get).toHaveBeenCalledTimes(1);
});

test('keeps unsaved permission changes when a background refresh fails', async () => {
  const recovered = Promise.withResolvers<typeof emptyPermissionsResponse>();
  const get = testing.fn().mockResolvedValue({data: toolbarTarget});
  const permissions = testing
    .fn()
    .mockResolvedValueOnce(emptyPermissionsResponse)
    .mockRejectedValueOnce(new Error('Permission refresh failed'))
    .mockReturnValueOnce(recovered.promise);
  renderPage(get, true, permissions);

  fireEvent.click(await screen.findByRole('tab', {name: 'Permissions (0)'}));
  fireEvent.click(screen.getByTitle('New Permission'));
  const dialog = await screen.findByRole('dialog');
  const select =
    within(dialog).getByTestId<HTMLSelectElement>('permission-select');
  const [, writeOption] = await getSelectItemElementsForSelect(select);
  fireEvent.click(writeOption);

  try {
    focusManager.setFocused(false);
    focusManager.setFocused(true);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load permissions.',
    );
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(select).toHaveValue('write');
    expect(screen.getTab('Permissions (0)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    await waitFor(() => {
      expect(screen.getByRole('button', {name: 'Retry'})).toBeDisabled();
    });
    recovered.resolve(emptyPermissionsResponse);
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(select).toHaveValue('write');
  } finally {
    focusManager.setFocused(undefined);
  }
});

test.each([
  {icon: 'new-icon', title: 'New Container Image Target', action: 'create'},
  {
    icon: 'edit-icon',
    title: 'Edit Container Image Target - Registry target',
    action: 'save',
  },
] as const)(
  'should open the dialog and $action the target from the toolbar',
  async ({icon, title, action}) => {
    const get = testing.fn().mockResolvedValue({data: toolbarTarget});
    const {ociimagetarget} = renderPage(get);
    fireEvent.click(await screen.findByTestId(icon));
    expect(await screen.findByText(title)).toBeVisible();
    fireEvent.click(screen.getDialogSaveButton());

    await waitFor(() => {
      expect(ociimagetarget[action]).toHaveBeenCalledOnce();
      expect(get).toHaveBeenCalledTimes(2);
      expect(get).toHaveBeenLastCalledWith({
        id: action === 'create' ? 'created-target' : 'target-1',
      });
    });
  },
);

test('should clone, export, and move a target to the trash from the toolbar', async () => {
  const get = testing
    .fn()
    .mockImplementation(({id}) =>
      Promise.resolve({data: makeToolbarTarget(id)}),
    );
  const {ociimagetarget} = renderPage(get);
  expect(await screen.findByTestId('manual-link')).toHaveAttribute(
    'href',
    expect.stringContaining('#managing-container-image-targets'),
  );
  expect(
    screen.queryByRole('cell', {name: 'Exclude Images'}),
  ).not.toBeInTheDocument();

  fireEvent.click(screen.getByTestId('clone-icon'));
  await waitFor(() =>
    expect(get).toHaveBeenLastCalledWith({id: 'cloned-target'}),
  );
  fireEvent.click(await screen.findByTestId('export-icon'));
  await waitFor(() =>
    expect(ociimagetarget.export).toHaveBeenCalledWith(
      expect.objectContaining({id: 'cloned-target'}),
    ),
  );
  fireEvent.click(screen.getByTestId('trashcan-icon'));
  expect(await screen.findByText('Container image target list')).toBeVisible();
  expect(ociimagetarget.delete).toHaveBeenCalledWith({id: 'cloned-target'});
});

test('should handle clone errors without leaving the target details', async () => {
  const get = testing.fn().mockResolvedValue({data: toolbarTarget});
  const {ociimagetarget} = renderPage(get);
  ociimagetarget.clone.mockRejectedValue(new Error('Clone failed'));
  fireEvent.click(await screen.findByTestId('clone-icon'));
  expect(await screen.findByText('Clone failed')).toBeVisible();
  expect(get).toHaveBeenCalledOnce();
});

test('should respect toolbar permissions', async () => {
  const get = testing.fn().mockResolvedValue({data: toolbarTarget});
  const {ociimagetarget, permissions} = renderPage(
    get,
    new Capabilities(['get_oci_image_targets']),
  );
  fireEvent.click(await screen.findByTestId('clone-icon'));
  fireEvent.click(screen.getByTestId('edit-icon'));
  fireEvent.click(screen.getByTestId('trashcan-icon'));
  expect(screen.queryByTestId('new-icon')).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(ociimagetarget.clone).not.toHaveBeenCalled();
  expect(ociimagetarget.delete).not.toHaveBeenCalled();

  fireEvent.click(screen.getTab('Permissions (0)'));
  expect(screen.getByText('No permissions available')).toBeVisible();
  expect(permissions).not.toHaveBeenCalled();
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
