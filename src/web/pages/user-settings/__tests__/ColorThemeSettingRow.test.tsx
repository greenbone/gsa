/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {notifications} from '@mantine/notifications';
import {beforeEach, describe, expect, test, testing} from '@gsa/testing';
import {fireEvent, rendererWithTableBody, screen, waitFor} from 'web/testing';
import ColorThemeSettingRow from 'web/pages/user-settings/ColorThemeSettingRow';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-gsa-theme');
});

describe('ColorThemeSettingRow', () => {
  test('shows the active theme in view mode', () => {
    const {render} = rendererWithTableBody();
    render(<ColorThemeSettingRow />);
    expect(screen.getByText('Greenbone Light')).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('only applies the selected theme on Save', async () => {
    const {render} = rendererWithTableBody();
    render(<ColorThemeSettingRow />);
    fireEvent.click(screen.getByTestId('edit-icon'));
    fireEvent.click(screen.getByTestId('form-select'));
    fireEvent.click(await screen.findByRole('option', {name: 'Tokyo Night'}));
    expect(document.documentElement).not.toHaveAttribute('data-gsa-theme');
    fireEvent.click(screen.getByTestId('save-icon'));
    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute(
        'data-gsa-theme',
        'tokyo-night',
      ),
    );
    expect(screen.queryByTestId('form-select')).not.toBeInTheDocument();
    expect(screen.getByText('Tokyo Night')).toBeVisible();
  });

  test('Cancel discards the selection and resets it for the next edit', async () => {
    const {render} = rendererWithTableBody();
    render(<ColorThemeSettingRow />);
    fireEvent.click(screen.getByTestId('edit-icon'));
    fireEvent.click(screen.getByTestId('form-select'));
    fireEvent.click(await screen.findByRole('option', {name: 'Tokyo Night'}));
    fireEvent.click(screen.getByTestId('X-icon'));
    expect(document.documentElement).not.toHaveAttribute('data-gsa-theme');
    expect(screen.getByText('Greenbone Light')).toBeVisible();
    fireEvent.click(screen.getByTestId('edit-icon'));
    expect(screen.getByTestId('form-select')).toHaveValue('Greenbone Light');
  });

  test('invalid import reports an error without changing the selection', async () => {
    const show = testing.spyOn(notifications, 'show');
    const {render} = rendererWithTableBody();
    const {container} = render(<ColorThemeSettingRow />);
    fireEvent.click(screen.getByTestId('edit-icon'));
    fireEvent.click(screen.getByTestId('form-select'));
    fireEvent.click(await screen.findByRole('option', {name: 'Tokyo Night'}));
    const file = new File(['not JSON'], 'invalid.json', {
      type: 'application/json',
    });
    Object.defineProperty(file, 'text', {value: async () => 'not JSON'});
    const input = container.querySelector('input[type="file"]');
    if (!input) throw new Error('Missing theme file input');
    fireEvent.change(input, {target: {files: [file]}});
    await waitFor(() =>
      expect(show).toHaveBeenCalledWith({
        color: 'red',
        message: 'This is not a valid theme file.',
      }),
    );
    expect(screen.getByTestId('form-select')).toHaveValue('Tokyo Night');
    expect(document.documentElement).not.toHaveAttribute('data-gsa-theme');
    show.mockRestore();
  });

  test('customizes the pending theme and saves it through the editor', async () => {
    const {render} = rendererWithTableBody();
    render(<ColorThemeSettingRow />);
    fireEvent.click(screen.getByTestId('edit-icon'));
    fireEvent.click(screen.getByTestId('form-select'));
    fireEvent.click(await screen.findByRole('option', {name: 'Tokyo Night'}));
    fireEvent.click(screen.getByRole('button', {name: 'Customize...'}));
    expect(screen.getByRole('textbox', {name: 'Name'})).toHaveValue(
      'Tokyo Night (custom)',
    );
    fireEvent.change(screen.getByRole('textbox', {name: 'Name'}), {
      target: {value: 'My theme'},
    });
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    await waitFor(() =>
      expect(screen.queryByTestId('form-select')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('My theme')).toBeVisible();
    expect(screen.getByText('Your changes have been saved.')).toBeVisible();
  });
});
