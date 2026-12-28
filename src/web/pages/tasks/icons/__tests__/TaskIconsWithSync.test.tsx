/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {rendererWith, fireEvent, screen} from 'web/testing';
import Capabilities from 'gmp/capabilities/capabilities';
import {
  OPENVASD_SCANNER_TYPE,
  SCAN_CLUSTER_OPENVASD_SCANNER_TYPE,
} from 'gmp/models/scanner';
import Task, {TASK_STATUS} from 'gmp/models/task';
import TaskIconWithSync from 'web/pages/tasks/icons/TaskIconWithSync';
import {setSyncStatus} from 'web/store/feedStatus/actions';

describe('TaskIconWithSync component tests', () => {
  const testCases = [
    {
      description:
        'should render StartIcon when type is "start" and not syncing',
      type: 'start' as const,
      taskStatus: TASK_STATUS.new,
      expectedTitle: 'Start',
      expectedFill: false,
      scannerType: SCAN_CLUSTER_OPENVASD_SCANNER_TYPE,
    },
    {
      description:
        'should render ResumeIcon when type is "resume" and not syncing',
      type: 'resume' as const,
      taskStatus: TASK_STATUS.stopped,
      expectedTitle: 'Resume',
      expectedFill: false,
      scannerType: OPENVASD_SCANNER_TYPE,
    },
    {
      description: 'should render syncing message when feed is syncing',
      type: 'start' as const,
      taskStatus: TASK_STATUS.new,
      expectedTitle: 'Feed is currently syncing. Please try again later.',
      expectedFill: true,
      isSyncing: true,
    },
  ];

  test.each(testCases)(
    '$description',
    ({
      type,
      taskStatus,
      expectedTitle,
      expectedFill,
      scannerType,
      isSyncing = false,
    }) => {
      const caps = new Capabilities(['everything']);
      const task = Task.fromElement({
        _id: 'test-id',
        status: taskStatus,
        target: {_id: '123'},
        scanner: scannerType
          ? {_id: 'scanner-id', type: scannerType}
          : undefined,
        permissions: {permission: [{name: 'everything'}]},
      });
      const clickHandler = testing.fn();

      const {render, store} = rendererWith({capabilities: caps, store: true});

      store.dispatch(setSyncStatus(isSyncing));

      const {element} = render(
        <TaskIconWithSync task={task} type={type} onClick={clickHandler} />,
      );

      if (!isSyncing) {
        expect(caps.mayOp(`${type}_task`)).toEqual(true);
        expect(task.userCapabilities.mayOp(`${type}_task`)).toEqual(true);

        fireEvent.click(element);

        expect(clickHandler).toHaveBeenCalled();
      }

      expect(element).toHaveAttribute('title', expectedTitle);
      if (expectedFill) {
        expect(element).toHaveAttribute('disabled');
        expect(element).toHaveAttribute('data-disabled', 'true');
      } else {
        expect(element).not.toHaveAttribute('disabled');
        expect(element).not.toHaveAttribute('data-disabled', 'true');
      }
    },
  );

  test.each([
    [TASK_STATUS.stopped, false],
    [TASK_STATUS.interrupted, false],
    [TASK_STATUS.stopped, true],
  ] as const)(
    'should omit Resume for a %s Scan Cluster task when syncing is %s',
    (status, isSyncing) => {
      const task = Task.fromElement({
        _id: 'task-id',
        status,
        target: {_id: 'target-id'},
        scanner: {
          _id: 'cluster-scanner',
          type: SCAN_CLUSTER_OPENVASD_SCANNER_TYPE,
        },
        permissions: {permission: [{name: 'everything'}]},
      });
      const {render, store} = rendererWith({capabilities: true, store: true});
      store.dispatch(setSyncStatus(isSyncing));
      render(<TaskIconWithSync task={task} type="resume" />);

      expect(screen.queryByTestId('resume-icon')).not.toBeInTheDocument();
    },
  );
});
