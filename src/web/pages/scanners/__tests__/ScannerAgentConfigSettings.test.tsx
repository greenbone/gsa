/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {
  fireEvent,
  rendererWith,
  screen,
  userEvent,
  wait,
  within,
} from 'web/testing';
import Scanner, {AGENT_CONTROLLER_SCANNER_TYPE} from 'gmp/models/scanner';
import {YES_VALUE} from 'gmp/parser';
import {createSession} from 'gmp/testing';
import ScannerAgentConfigSettings from 'web/pages/scanners/ScannerAgentConfigSettings';

const createMockScanner = (
  scheduleItems: string[] | {cron: string; max_delay_seconds: number}[] = [
    '0 */12 * * *',
  ],
) => {
  return Scanner.fromElement({
    _id: 'scanner-1',
    name: 'Test Scanner',
    type: AGENT_CONTROLLER_SCANNER_TYPE,
    agent_control_config_defaults: {
      agent_defaults: {
        agent_control: {
          retry: {
            attempts: 3,
            delay_in_seconds: 10,
            max_jitter_in_seconds: 5,
          },
        },
        agent_script_executor: {
          bulk_size: 100,
          bulk_throttle_time_in_ms: 500,
          indexer_dir_depth: 3,
          scheduler_cron_time: {
            item: scheduleItems,
          },
        },
        heartbeat: {
          interval_in_seconds: 300,
          miss_until_inactive: 3,
        },
      },
      agent_control_defaults: {
        update_to_latest: YES_VALUE,
      },
    },
  });
};

const createGmp = ({
  modifyAgentControlConfig = testing.fn().mockResolvedValue({data: {}}),
} = {}) => ({
  session: createSession({token: 'test-token'}),
  settings: {},
  scanner: {modifyAgentControlConfig},
});

describe('ScannerAgentConfigSettings tests', () => {
  test('should render all configuration sections', () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    expect(
      screen.getByText('Agent Control - Retry Settings'),
    ).toBeInTheDocument();
    expect(screen.getByText('Agent Script Executor')).toBeInTheDocument();
    expect(screen.getByText('Heartbeat')).toBeInTheDocument();
    expect(screen.getByText('Agent Control Defaults')).toBeInTheDocument();
    expect(screen.queryByText('File Search')).not.toBeInTheDocument();
  });

  test('should display retry settings with correct values', () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    expect(screen.getByText('Retry Attempts')).toBeInTheDocument();
    expect(screen.getAllByText('3')[0]).toBeInTheDocument();
    expect(screen.getByText('Retry Delay (seconds)')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('Max Jitter (seconds)')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  test('should display agent script executor settings', () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    expect(screen.getByText('Bulk Size')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText('Bulk Throttle Time (ms)')).toBeInTheDocument();
    expect(screen.getByText('500')).toBeInTheDocument();
    expect(screen.getByText('Indexer Directory Depth')).toBeInTheDocument();
    expect(screen.getAllByText('3').length).toBeGreaterThan(0);
    expect(screen.getByText('Scheduler Cron Times')).toBeInTheDocument();
    expect(
      screen.getByRole('row', {name: /^Cron expression/}),
    ).toHaveTextContent('0 */12 * * *');
    expect(
      screen.getByRole('row', {name: /^Max delay \(seconds\)/}),
    ).toHaveTextContent('0');
  });

  test('should display heartbeat settings', () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    expect(screen.getByText('Interval (seconds)')).toBeInTheDocument();
    expect(screen.getByText('300')).toBeInTheDocument();
    expect(screen.getByText('Miss Until Inactive')).toBeInTheDocument();
    expect(screen.getAllByText('3').length).toBeGreaterThan(0);
  });

  test('should display update to latest setting', () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    expect(screen.getByText('Update to Latest')).toBeInTheDocument();
    expect(screen.getByText('Yes')).toBeInTheDocument();
  });

  test('should enter edit mode when edit button is clicked', async () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    const editButtons = screen.getAllByTestId('edit-icon');
    fireEvent.click(editButtons[0]); // Click first edit button (attempts)

    await wait();

    // Should show number input in edit mode
    const numberInput = screen.getByDisplayValue('3');
    expect(numberInput).toBeInTheDocument();
  });

  test('should save changes when save button is clicked', async () => {
    const gmp = createGmp();

    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    // Enter edit mode
    const editButtons = screen.getAllByTestId('edit-icon');
    fireEvent.click(editButtons[0]); // Edit retry attempts

    await wait();

    // Change value
    const numberInput = screen.getByDisplayValue('3');
    fireEvent.change(numberInput, {target: {value: '5'}});

    // Click save
    const saveButton = screen.getByTitle('Save');
    fireEvent.click(saveButton);

    await wait();

    expect(gmp.scanner.modifyAgentControlConfig).toHaveBeenCalledWith({
      id: 'scanner-1',
      attempts: 5,
      delayInSeconds: 10,
      maxJitterInSeconds: 5,
      bulkSize: 100,
      bulkThrottleTimeInMs: 500,
      indexerDirDepth: 3,
      schedulerCronTimes: [{cron: '0 */12 * * *', maxDelaySeconds: 0}],
      intervalInSeconds: 300,
      missUntilInactive: 3,
      updateToLatest: YES_VALUE,
    });
    expect(handleChanged).toHaveBeenCalled();
  });

  test('should cancel edit mode when cancel button is clicked', async () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    // Enter edit mode
    const editButtons = screen.getAllByTestId('edit-icon');
    fireEvent.click(editButtons[0]);

    await wait();

    // Change value
    const numberInput = screen.getByDisplayValue('3');
    fireEvent.change(numberInput, {target: {value: '10'}});

    // Click cancel
    const cancelButton = screen.getByTitle('Cancel');
    fireEvent.click(cancelButton);

    await wait();

    // Should exit edit mode and restore original value
    expect(screen.queryByDisplayValue('10')).not.toBeInTheDocument();
  });

  test('should handle error when save fails', async () => {
    const modifyAgentControlConfig = testing
      .fn()
      .mockRejectedValue(new Error('Save failed'));

    const gmp = createGmp({modifyAgentControlConfig});

    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    // Enter edit mode
    const editButtons = screen.getAllByTestId('edit-icon');
    fireEvent.click(editButtons[0]);

    await wait();

    // Click save
    const saveButton = screen.getByTitle('Save');
    fireEvent.click(saveButton);

    await wait();

    // Should display error message
    expect(screen.getByText('Save failed')).toBeInTheDocument();
  });

  test('should edit cron expression field', async () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    // Find and click edit button for scheduler cron time
    const editButtons = screen.getAllByTestId('edit-icon');
    // Find the one for scheduler cron time (should be 7th: 3 retry + 4 script executor)
    fireEvent.click(editButtons[6]);

    await wait();

    // Should show the SchedulerCronField with its title
    expect(screen.getByText('Scheduler Options')).toBeInTheDocument();
    const selectInput = screen.getSelectElement();
    expect(selectInput).toBeInTheDocument();
  });

  test('should edit update to latest radio field', async () => {
    const scanner = createMockScanner();
    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    // Find and click edit button for update to latest
    const editButtons = screen.getAllByTestId('edit-icon');
    const lastEditButton = editButtons.at(-1);
    if (lastEditButton) {
      fireEvent.click(lastEditButton);
    }

    await wait();

    // Should show radio buttons
    const yesRadio = screen.getByRole('radio', {name: 'Yes'});
    const noRadio = screen.getByRole('radio', {name: 'No'});
    expect(yesRadio).toBeInTheDocument();
    expect(noRadio).toBeInTheDocument();
    expect(yesRadio).toBeChecked();
  });

  test('should handle scanner with missing agentControlConfig', () => {
    const scanner = Scanner.fromElement({
      _id: 'scanner-2',
      name: 'Scanner Without Config',
      type: AGENT_CONTROLLER_SCANNER_TYPE,
    });

    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    // Should render with default values (0 for numbers, empty for arrays)
    expect(
      screen.getByText('Agent Control - Retry Settings'),
    ).toBeInTheDocument();
    const zeros = screen.getAllByText('0');
    expect(zeros.length).toBeGreaterThan(0); // Default values
  });

  test('should display "Not set" for empty scheduler cron times', () => {
    const scanner = Scanner.fromElement({
      _id: 'scanner-3',
      name: 'Scanner',
      type: AGENT_CONTROLLER_SCANNER_TYPE,
      agent_control_config_defaults: {
        agent_defaults: {
          agent_control: {
            retry: {
              attempts: 0,
              delay_in_seconds: 0,
              max_jitter_in_seconds: 0,
            },
          },
          agent_script_executor: {
            bulk_size: 0,
            bulk_throttle_time_in_ms: 0,
            indexer_dir_depth: 0,
            scheduler_cron_time: {
              item: [],
            },
          },
          heartbeat: {
            interval_in_seconds: 0,
            miss_until_inactive: 0,
          },
        },
      },
    });

    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    expect(screen.getByText('Not set')).toBeInTheDocument();
  });

  test('should handle missing scanner ID when saving', async () => {
    const scanner = Scanner.fromElement({
      _id: '',
      name: 'Scanner Without ID',
      type: AGENT_CONTROLLER_SCANNER_TYPE,
      agent_control_config_defaults: {
        agent_defaults: {
          agent_control: {
            retry: {
              attempts: 3,
              delay_in_seconds: 10,
              max_jitter_in_seconds: 5,
            },
          },
          agent_script_executor: {
            bulk_size: 100,
            bulk_throttle_time_in_ms: 500,
            indexer_dir_depth: 3,
            scheduler_cron_time: {
              item: ['0 */12 * * *'],
            },
          },
          heartbeat: {
            interval_in_seconds: 300,
            miss_until_inactive: 3,
          },
        },
      },
    });

    const handleChanged = testing.fn();
    const handleError = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({gmp, capabilities: true});

    render(
      <ScannerAgentConfigSettings
        scanner={scanner}
        onChanged={handleChanged}
        onError={handleError}
      />,
    );

    // Enter edit mode
    const editButtons = screen.getAllByTestId('edit-icon');
    fireEvent.click(editButtons[0]);

    await wait();

    // Click save
    const saveButton = screen.getByTitle('Save');
    fireEvent.click(saveButton);

    await wait();

    // Should show error about missing scanner ID
    expect(
      screen.getByText('Cannot save: scanner ID is missing.'),
    ).toBeInTheDocument();
  });
});

describe('ScannerAgentConfigSettings multiple schedules', () => {
  const createMultiCronScanner = () => {
    const scanner = createMockScanner();
    const agentDefaults = scanner.agentControlConfig?.agentDefaults;
    if (!agentDefaults) {
      throw new Error('Mock scanner is missing agent defaults');
    }
    agentDefaults.agentScriptExecutor.schedulerCronTimes = [
      {cron: '0 5 * * *', maxDelaySeconds: 0},
      {cron: '0 7 * * *', maxDelaySeconds: 0},
    ];
    return scanner;
  };

  test('preserves fetched schedule order and cron-delay pairs in view, edit, and save', async () => {
    const schedules = [
      {cron: '0 8 * * *', maxDelaySeconds: 44},
      {cron: '0 2 * * *', maxDelaySeconds: 12},
      {cron: '0 8 * * *', maxDelaySeconds: 7},
    ];
    let expectedSchedules = schedules;
    const scanner = createMockScanner(
      schedules.map(({cron, maxDelaySeconds}) => ({
        cron,
        max_delay_seconds: maxDelaySeconds,
      })),
    );

    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});
    render(
      <ScannerAgentConfigSettings scanner={scanner} onError={testing.fn()} />,
    );

    const expectViewOrder = () => {
      expectedSchedules.forEach(({cron, maxDelaySeconds}, index) => {
        const card = screen.getByText(`Schedule ${index + 1}`).parentElement;
        if (!card) {
          throw new Error('Schedule card is missing');
        }
        const [cronLabel, cronValue, delayLabel, delayValue] =
          within(card).getAllByRole('cell');
        expect(cronLabel.textContent).toBe('Cron expression');
        expect(cronValue.textContent).toBe(cron);
        expect(delayLabel.textContent).toBe('Max delay (seconds)');
        expect(delayValue.textContent).toBe(String(maxDelaySeconds));
      });
    };

    const readEditOrder = () =>
      expectedSchedules.map(({cron, maxDelaySeconds}, index) => {
        const scheduleLabel = screen.getByText(`Schedule ${index + 1}`);
        const scheduleFields = scheduleLabel.parentElement;
        if (!scheduleFields) {
          throw new Error('Schedule fields are missing');
        }
        return {
          cron: (
            within(scheduleFields).getByDisplayValue(cron) as HTMLInputElement
          ).value,
          maxDelaySeconds: Number(
            (
              within(scheduleFields).getByDisplayValue(
                String(maxDelaySeconds),
              ) as HTMLInputElement
            ).value,
          ),
        };
      });

    expectViewOrder();
    fireEvent.click(screen.getAllByTestId('edit-icon')[6]);
    expect(readEditOrder()).toEqual(schedules);

    const scheduleTwoFields = screen.getByText('Schedule 2').parentElement;
    if (!scheduleTwoFields) {
      throw new Error('Schedule 2 fields are missing');
    }
    fireEvent.change(within(scheduleTwoFields).getByDisplayValue('0 2 * * *'), {
      target: {value: '0 1 * * *'},
    });
    fireEvent.change(within(scheduleTwoFields).getByDisplayValue('12'), {
      target: {value: '21'},
    });
    expectedSchedules = [
      schedules[0],
      {cron: '0 1 * * *', maxDelaySeconds: 21},
      schedules[2],
    ];
    expect(readEditOrder()).toEqual(expectedSchedules);

    fireEvent.click(screen.getByTitle('Save'));
    await wait();

    expect(gmp.scanner.modifyAgentControlConfig).toHaveBeenCalledWith(
      expect.objectContaining({schedulerCronTimes: expectedSchedules}),
    );
    expectViewOrder();
  });

  test('preserves every schedule when saving another setting', async () => {
    const schedules = [
      {cron: '0 */4 * * *', maxDelaySeconds: 44},
      {cron: '0 */8 * * *', maxDelaySeconds: 0},
      {cron: '0 */12 * * *', maxDelaySeconds: 11},
    ];
    const scanner = createMockScanner(
      schedules.map(({cron, maxDelaySeconds}) => ({
        cron,
        max_delay_seconds: maxDelaySeconds,
      })),
    );
    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});
    render(
      <ScannerAgentConfigSettings scanner={scanner} onError={testing.fn()} />,
    );
    schedules.forEach(({cron, maxDelaySeconds}, index) => {
      const card = screen.getByText(`Schedule ${index + 1}`).parentElement;
      if (!card) {
        throw new Error('Schedule card is missing');
      }
      expect(within(card).getByText(cron)).toBeInTheDocument();
      expect(
        within(card).getByText(String(maxDelaySeconds)),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByTestId('edit-icon')[0]);
    fireEvent.change(screen.getByDisplayValue('3'), {target: {value: '5'}});
    fireEvent.click(screen.getByTitle('Save'));
    await wait();
    expect(gmp.scanner.modifyAgentControlConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        attempts: 5,
        schedulerCronTimes: schedules,
      }),
    );
  });

  test('saves edits and additions as a full schedule array', async () => {
    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});
    render(
      <ScannerAgentConfigSettings
        scanner={createMultiCronScanner()}
        onError={testing.fn()}
      />,
    );
    fireEvent.click(screen.getAllByTestId('edit-icon')[6]);
    fireEvent.change(screen.getByDisplayValue('0 7 * * *'), {
      target: {value: '0 9 * * *'},
    });
    fireEvent.click(screen.getByRole('button', {name: 'Add schedule'}));
    fireEvent.click(screen.getByTitle('Save'));
    await wait();
    expect(gmp.scanner.modifyAgentControlConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        schedulerCronTimes: [
          {cron: '0 5 * * *', maxDelaySeconds: 0},
          {cron: '0 9 * * *', maxDelaySeconds: 0},
          {cron: '0 * * * *', maxDelaySeconds: 0},
        ],
      }),
    );
  });

  test('discards schedule additions and removals when canceled', async () => {
    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});
    render(
      <ScannerAgentConfigSettings
        scanner={createMultiCronScanner()}
        onError={testing.fn()}
      />,
    );
    fireEvent.click(screen.getAllByTestId('edit-icon')[6]);
    fireEvent.click(screen.getByRole('button', {name: 'Remove schedule 1'}));
    fireEvent.click(screen.getByRole('button', {name: 'Add schedule'}));
    fireEvent.click(screen.getByTitle('Cancel'));
    await wait();
    expect(screen.getByText('0 5 * * *')).toBeInTheDocument();
    expect(screen.getByText('0 7 * * *')).toBeInTheDocument();
    expect(gmp.scanner.modifyAgentControlConfig).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByTestId('edit-icon')[6]);
    expect(screen.getByDisplayValue('0 5 * * *')).toBeInTheDocument();
    expect(screen.getByDisplayValue('0 7 * * *')).toBeInTheDocument();
  });
});

describe('ScannerAgentConfigSettings saved and refreshed values', () => {
  test('saves, preserves and clears default exclusions', async () => {
    const gmp = createGmp();
    const onError = testing.fn();
    const {render} = rendererWith({gmp, capabilities: true});
    const scannerWithPaths = (paths: string[]) => {
      const scanner = createMockScanner();
      const defaults = scanner.agentControlConfig?.agentDefaults;
      if (defaults) {
        defaults.fileSearch = {excludedPaths: paths};
      }
      return scanner;
    };
    const windowsPath = 'C:\\ProgramData\\Cache';
    const linuxPath = '/opt/private,cache';
    const {rerender} = render(
      <ScannerAgentConfigSettings
        scanner={scannerWithPaths([windowsPath])}
        onError={onError}
      />,
    );
    const pathRow = () =>
      within(screen.getByRole('row', {name: /Excluded paths/}));

    expect(pathRow().getByText(windowsPath)).toBeVisible();
    fireEvent.click(pathRow().getByTestId('edit-icon'));
    await userEvent.type(
      pathRow().getByRole('combobox', {name: 'Excluded paths'}),
      linuxPath + '{enter}',
    );
    fireEvent.click(pathRow().getByTitle('Save'));
    await wait();
    expect(gmp.scanner.modifyAgentControlConfig).toHaveBeenLastCalledWith(
      expect.objectContaining({excludedPaths: [windowsPath, linuxPath]}),
    );

    const heartbeatRow = within(
      screen.getByRole('row', {name: /^Interval \(seconds\)/}),
    );
    fireEvent.click(heartbeatRow.getByTestId('edit-icon'));
    fireEvent.change(heartbeatRow.getByDisplayValue('300'), {
      target: {value: '400'},
    });
    fireEvent.click(heartbeatRow.getByTitle('Save'));
    await wait();
    expect(gmp.scanner.modifyAgentControlConfig).toHaveBeenLastCalledWith(
      expect.objectContaining({
        intervalInSeconds: 400,
        excludedPaths: [windowsPath, linuxPath],
      }),
    );

    rerender(
      <ScannerAgentConfigSettings
        scanner={scannerWithPaths([windowsPath, linuxPath])}
        onError={onError}
      />,
    );
    expect(pathRow().getByText(linuxPath)).toBeVisible();
    fireEvent.click(pathRow().getByTestId('edit-icon'));
    fireEvent.click(pathRow().getByTitle('Clear'));
    await wait();
    expect(gmp.scanner.modifyAgentControlConfig).toHaveBeenLastCalledWith(
      expect.objectContaining({excludedPaths: []}),
    );
    rerender(
      <ScannerAgentConfigSettings
        scanner={scannerWithPaths([])}
        onError={onError}
      />,
    );
    expect(pathRow().getByText('Not set')).toBeVisible();
    expect(onError).not.toHaveBeenCalled();
  });

  test('preserves saved schedules in subsequent saves and uses refreshed server values', async () => {
    const gmp = createGmp();
    const scanner = createMockScanner();
    const onError = testing.fn();
    const {render} = rendererWith({gmp, capabilities: true});
    const {rerender} = render(
      <ScannerAgentConfigSettings scanner={scanner} onError={onError} />,
    );

    fireEvent.click(screen.getAllByTestId('edit-icon')[6]);
    fireEvent.click(screen.getByRole('button', {name: 'Add schedule'}));
    fireEvent.click(screen.getByTitle('Save'));
    await wait();
    expect(screen.getByText('0 */12 * * *')).toBeInTheDocument();
    expect(screen.getByText('0 * * * *')).toBeInTheDocument();

    fireEvent.click(screen.getAllByTestId('edit-icon')[0]);
    fireEvent.change(screen.getByDisplayValue('3'), {target: {value: '5'}});
    fireEvent.click(screen.getByTitle('Save'));
    await wait();
    expect(gmp.scanner.modifyAgentControlConfig).toHaveBeenLastCalledWith(
      expect.objectContaining({
        attempts: 5,
        schedulerCronTimes: [
          {cron: '0 */12 * * *', maxDelaySeconds: 0},
          {cron: '0 * * * *', maxDelaySeconds: 0},
        ],
      }),
    );

    const refreshedScanner = createMockScanner();
    const agentDefaults = refreshedScanner.agentControlConfig?.agentDefaults;
    if (!agentDefaults) {
      throw new Error('Mock scanner is missing agent defaults');
    }
    agentDefaults.agentControl.retry.attempts = 7;
    agentDefaults.agentScriptExecutor.schedulerCronTimes = [
      {cron: '0 12 * * *', maxDelaySeconds: 0},
    ];
    rerender(
      <ScannerAgentConfigSettings
        scanner={refreshedScanner}
        onError={onError}
      />,
    );
    expect(screen.getByText('0 12 * * *')).toBeInTheDocument();
    expect(screen.queryByText('0 */12 * * *')).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByTestId('edit-icon')[0]);
    expect(screen.getByDisplayValue('7')).toBeInTheDocument();
  });
});
