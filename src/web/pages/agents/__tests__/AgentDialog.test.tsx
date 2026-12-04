/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {beforeEach, describe, expect, test, testing} from '@gsa/testing';
import {fireEvent, rendererWith, screen, userEvent, wait} from 'web/testing';
import dayjs from 'dayjs';
import {createSession} from 'gmp/testing';
import AgentDialog from 'web/pages/agents/AgentDialog';

const onSave = testing.fn();
const onClose = testing.fn();

const createGmp = () => ({
  session: createSession(),
});

describe('AgentDialog tests', () => {
  beforeEach(() => {
    onSave.mockClear();
    onClose.mockClear();
  });

  test('should render without issues and close', () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(<AgentDialog onClose={onClose} onSave={onSave} />);

    expect(screen.getByText('Edit Agent Details')).toBeInTheDocument();

    const close = screen.getDialogCloseButton();
    fireEvent.click(close);

    expect(onClose).toHaveBeenCalled();
  });

  test('should call onSave with default values', async () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(<AgentDialog onClose={onClose} onSave={onSave} />);

    const save = screen.getDialogSaveButton();
    fireEvent.click(save);

    await wait();

    expect(onSave).toHaveBeenCalledWith({
      comment: undefined,
      id: undefined,
      intervalInSeconds: 300,
      ipAddress: '',
      name: 'Unnamed',
      port: 0,
      updateToLatest: false,
    });
  });

  test('should render edit dialog with existing values', () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(
      <AgentDialog
        comment="Test comment"
        intervalInSeconds={600}
        name="Test Agent"
        port={4442}
        title="Edit Agent"
        onClose={onClose}
        onSave={onSave}
      />,
    );

    expect(screen.getByText('Edit Agent')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Test Agent')).toBeInTheDocument();
    expect(screen.getByDisplayValue('4442')).toBeInTheDocument();
    expect(screen.getByDisplayValue('600')).toBeInTheDocument();
  });

  test('should hide scheduler cron field', () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(<AgentDialog onClose={onClose} onSave={onSave} />);

    expect(screen.getByText('Configuration Details')).toBeInTheDocument();

    expect(screen.queryByText('Scheduler Options')).not.toBeInTheDocument();
    expect(
      screen.queryByName('schedulerCronExpression'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Custom cron expression'),
    ).not.toBeInTheDocument();
  });

  test('should submit excluded paths as tags and clear removed paths', async () => {
    const {render} = rendererWith({gmp: createGmp()});
    const windowsPath = String.raw`C:\ProgramData\Example\Cache`;

    render(
      <AgentDialog
        excludedPaths={[windowsPath]}
        onClose={onClose}
        onSave={onSave}
      />,
    );

    expect(screen.getByText(windowsPath)).toBeVisible();
    expect(
      screen.getByRole('region', {
        name: 'More information about excluded paths',
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getDialogSaveButton());
    await wait();
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({excludedPaths: [windowsPath]}),
    );

    const tag = screen.getByText(windowsPath).parentElement;
    const removeButton = tag?.querySelector('button');
    expect(removeButton).toBeTruthy();
    if (!removeButton) {
      throw new Error('Remove button not found');
    }
    fireEvent.click(removeButton);
    fireEvent.click(screen.getDialogSaveButton());
    await wait();
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({excludedPaths: []}),
    );
  });

  test('should preserve commas when adding excluded paths', async () => {
    const {render} = rendererWith({gmp: createGmp()});
    const path = '/opt/private,cache';

    render(<AgentDialog onClose={onClose} onSave={onSave} />);

    await userEvent.type(
      screen.getByRole('combobox', {name: /^Excluded paths/}),
      path + '{enter}',
    );
    fireEvent.click(screen.getDialogSaveButton());
    await wait();

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({excludedPaths: [path]}),
    );
  });

  test('should handle form field changes', async () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(<AgentDialog onClose={onClose} onSave={onSave} />);

    const save = screen.getDialogSaveButton();
    fireEvent.click(save);

    await wait();

    expect(onSave).toHaveBeenCalledWith({
      comment: undefined,
      id: undefined,
      intervalInSeconds: 300,
      ipAddress: '',
      name: 'Unnamed',
      port: 0,
      updateToLatest: false,
    });
  });

  test('should render status information when provided', () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(
      <AgentDialog
        configurationUpdated={dayjs('2026-01-01T09:00:00.000Z')}
        heartbeatReceived={dayjs('2026-01-01T09:55:00.000Z')}
        lastContact={dayjs('2026-01-01T10:00:00.000Z')}
        name="Test Agent"
        status="authorized"
        title="Edit Agent"
        onClose={onClose}
        onSave={onSave}
      />,
    );

    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText('Last Contact')).toBeInTheDocument();
    expect(screen.getByText('Heartbeat received')).toBeInTheDocument();
    expect(
      screen.getByText('Configuration updated/System scan completed'),
    ).toBeInTheDocument();
  });

  test('should show status section', () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(<AgentDialog onClose={onClose} onSave={onSave} />);

    expect(screen.getByText('Status')).toBeInTheDocument();
  });

  test('should render updateToLatest checkbox with false as default', () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(<AgentDialog onClose={onClose} onSave={onSave} />);

    expect(screen.getByText('Automatic Update Settings')).toBeInTheDocument();
    expect(screen.getByText('Enable automatic updates')).toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox', {
      name: 'Enable automatic updates',
    });

    expect(checkbox).toBeInTheDocument();
    expect(checkbox).not.toBeChecked();
  });

  test('should render updateToLatest checkbox with true when provided', () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(
      <AgentDialog updateToLatest={true} onClose={onClose} onSave={onSave} />,
    );

    const checkbox = screen.getByRole('checkbox', {
      name: 'Enable automatic updates',
    });

    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toBeChecked();
  });

  test('should handle updateToLatest checkbox change and include it in onSave', async () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(<AgentDialog onClose={onClose} onSave={onSave} />);

    const checkbox = screen.getByRole('checkbox', {
      name: 'Enable automatic updates',
    });

    expect(checkbox).not.toBeChecked();

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    const save = screen.getDialogSaveButton();
    fireEvent.click(save);

    await wait();

    expect(onSave).toHaveBeenCalledWith({
      comment: undefined,
      id: undefined,
      intervalInSeconds: 300,
      ipAddress: '',
      name: 'Unnamed',
      port: 0,
      updateToLatest: true,
    });
  });

  test('should maintain updateToLatest value from props and save correctly', async () => {
    const {render} = rendererWith({gmp: createGmp()});

    render(
      <AgentDialog
        name="Test Agent"
        updateToLatest={true}
        onClose={onClose}
        onSave={onSave}
      />,
    );

    const checkbox = screen.getByRole('checkbox', {
      name: 'Enable automatic updates',
    });
    expect(checkbox).toBeChecked();

    const save = screen.getDialogSaveButton();
    fireEvent.click(save);

    await wait();

    expect(onSave).toHaveBeenCalledWith({
      comment: undefined,
      id: undefined,
      intervalInSeconds: 300,
      ipAddress: '',
      name: 'Test Agent',
      port: 0,
      updateToLatest: true,
    });
  });
});
