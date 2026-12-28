/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test, testing} from '@gsa/testing';
import {
  fireEvent,
  getSelectItemElementsForSelect,
  rendererWith,
  screen,
} from 'web/testing';
import User from 'gmp/models/user';
import UsersConfirmDeleteDialog from 'web/pages/users/UsersConfirmDeleteDialog';

const user = User.fromElement({
  _id: '1234',
  name: 'user 1',
});

const inheritor = User.fromElement({
  _id: '5678',
  name: 'user 2',
});

describe('ConfirmDeleteDialog', () => {
  test('should default to no inheritor and reflect changes to inheritorId', () => {
    const {render} = rendererWith();
    const {rerender} = render(
      <UsersConfirmDeleteDialog inheritorUsers={[inheritor]} />,
    );

    expect(screen.getSelectElement()).toHaveValue('--');

    rerender(
      <UsersConfirmDeleteDialog
        inheritorId="5678"
        inheritorUsers={[inheritor]}
      />,
    );

    expect(screen.getSelectElement()).toHaveValue('user 2');
  });

  test.each([
    {label: 'user 2', id: '5678'},
    {label: 'Current User', id: 'self'},
  ])('should report $id when selecting $label', async ({label, id}) => {
    const {render} = rendererWith();
    const onInheritorChange = testing.fn();
    render(
      <UsersConfirmDeleteDialog
        inheritorUsers={[inheritor]}
        onInheritorChange={onInheritorChange}
      />,
    );

    await getSelectItemElementsForSelect(screen.getSelectElement());
    fireEvent.click(screen.getByRole('option', {name: label}));

    expect(onInheritorChange).toHaveBeenCalledWith(id, 'inheritorId');
  });

  test('should render single-user delete warning', () => {
    const {render} = rendererWith();
    render(
      <UsersConfirmDeleteDialog
        deleteUsers={[user]}
        inheritorUsers={[inheritor]}
      />,
    );

    screen.getByRole('heading', {name: 'User user 1 will be deleted.'});
    screen.getByText('Current User');
    screen.getByText('user 2');
  });

  test('should render multi-user delete warning', () => {
    const {render} = rendererWith();
    render(
      <UsersConfirmDeleteDialog
        deleteUsers={[user, inheritor]}
        inheritorUsers={[inheritor]}
      />,
    );

    screen.getByRole('heading', {name: '2 users will be deleted'});
  });

  test('should call onErrorClose when closing dialog error', () => {
    const onErrorClose = testing.fn();
    const {render} = rendererWith();
    render(
      <UsersConfirmDeleteDialog
        deleteUsers={[user]}
        error="Delete failed"
        inheritorUsers={[inheritor]}
        onErrorClose={onErrorClose}
      />,
    );

    const closeIcon = screen.getByTestId('close-button');
    closeIcon.click();
    expect(onErrorClose).toHaveBeenCalled();
  });
});
