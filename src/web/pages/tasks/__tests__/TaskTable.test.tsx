/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {rendererWith, fireEvent, screen} from 'web/testing';
import Features from 'gmp/capabilities/features';
import CollectionCounts from 'gmp/collection/collection-counts';
import QueryFilter from 'gmp/models/filter/query-filter';
import Task, {TASK_STATUS} from 'gmp/models/task';
import {createSession} from 'gmp/testing';
import Table from 'web/pages/tasks/TaskTable';

const lastReport = {
  report: {
    _id: '1234',
    timestamp: '2019-08-10T12:51:27Z',
    severity: 5.0,
  },
};

const lastReport2 = {
  report: {
    _id: '1234',
    timestamp: '2019-07-10T12:51:27Z',
    severity: 10.0,
  },
};

const currentReport = {
  report: {
    _id: '5678',
    timestamp: '2019-07-10T12:51:27Z',
  },
};

const task = Task.fromElement({
  _id: '1234',
  owner: {name: 'admin'},
  name: 'foo',
  comment: 'bar',
  status: TASK_STATUS.done,
  alterable: 0,
  report_count: {__text: 1, finished: 1},
  last_report: lastReport,
  permissions: {permission: [{name: 'everything'}]},
  target: {_id: 'id1', name: 'target1'},
});

const task2 = Task.fromElement({
  _id: '12345',
  owner: {name: 'user'},
  name: 'lorem',
  comment: 'ipsum',
  status: TASK_STATUS.new,
  alterable: 0,
  report_count: {__text: 0, finished: 0},
  permissions: {permission: [{name: 'everything'}]},
  target: {_id: 'id2', name: 'target2'},
});

const task3 = Task.fromElement({
  _id: '123456',
  owner: {name: 'user'},
  name: 'hello',
  comment: 'world',
  status: TASK_STATUS.running,
  alterable: 0,
  current_report: currentReport,
  last_report: lastReport2,
  report_count: {__text: 2, finished: 1},
  permissions: {permission: [{name: 'everything'}]},
  target: {_id: 'id2', name: 'target2'},
});

const counts = new CollectionCounts({
  first: 1,
  all: 1,
  filtered: 1,
  length: 1,
  rows: 2,
});

const filter = QueryFilter.fromString('rows=2');

const createGmp = () => ({
  settings: {},
  session: createSession(),
});

describe('TaskTable tests', () => {
  test('should link to the container image target from the task preview', () => {
    const containerTask = Task.fromElement({
      _id: 'container-task-1',
      name: 'Container image scan',
      status: TASK_STATUS.done,
      oci_image_target: {_id: 'oci123', name: 'my-container-image'},
    });
    const {render} = rendererWith({
      gmp: createGmp(),
      capabilities: true,
      features: new Features(['ENABLE_CONTAINER_SCANNING']),
      router: true,
      store: true,
    });
    render(
      <Table
        entities={[containerTask]}
        entitiesCounts={counts}
        filter={filter}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Show preview for Container image scan',
      }),
    );
    expect(
      screen.getByRole('link', {name: 'my-container-image'}),
    ).toHaveAttribute('href', '/oci-image-target/oci123');
  });

  test('should render', () => {
    const handleReportImport = testing.fn();
    const handleTaskClone = testing.fn();
    const handleTaskDelete = testing.fn();
    const handleTaskDownload = testing.fn();
    const handleTaskEdit = testing.fn();
    const handleTaskResume = testing.fn();
    const handleTaskStart = testing.fn();
    const handleTaskStop = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({
      gmp,
      capabilities: true,
      router: true,
    });
    render(
      <Table
        entities={[task, task2, task3]}
        entitiesCounts={counts}
        filter={filter}
        onReportImportClick={handleReportImport}
        onTaskCloneClick={handleTaskClone}
        onTaskDeleteClick={handleTaskDelete}
        onTaskDownloadClick={handleTaskDownload}
        onTaskEditClick={handleTaskEdit}
        onTaskResumeClick={handleTaskResume}
        onTaskStartClick={handleTaskStart}
        onTaskStopClick={handleTaskStop}
      />,
    );

    const header = screen.queryAllByRole('columnheader');
    expect(header[0]).toHaveTextContent('Name');
    expect(header[1]).toHaveTextContent('Type');
    expect(header[2]).toHaveTextContent('Status');
    expect(header[3]).toHaveTextContent('Reports');
    expect(header[4]).toHaveTextContent('Last Report');
    expect(header[5]).toHaveTextContent('Severity');
    expect(header[6]).toHaveTextContent('Trend');
    expect(header[7]).toHaveTextContent('Actions');
  });

  test('should unfold all details', () => {
    const handleReportImport = testing.fn();
    const handleTaskClone = testing.fn();
    const handleTaskDelete = testing.fn();
    const handleTaskDownload = testing.fn();
    const handleTaskEdit = testing.fn();
    const handleTaskResume = testing.fn();
    const handleTaskStart = testing.fn();
    const handleTaskStop = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({
      gmp,
      capabilities: true,
      router: true,
      store: true,
    });
    const {element} = render(
      <Table
        entities={[task, task2, task3]}
        entitiesCounts={counts}
        filter={filter}
        onReportImportClick={handleReportImport}
        onTaskCloneClick={handleTaskClone}
        onTaskDeleteClick={handleTaskDelete}
        onTaskDownloadClick={handleTaskDownload}
        onTaskEditClick={handleTaskEdit}
        onTaskResumeClick={handleTaskResume}
        onTaskStartClick={handleTaskStart}
        onTaskStopClick={handleTaskStop}
      />,
    );

    expect(element).not.toHaveTextContent('target1');
    expect(element).not.toHaveTextContent('target2');

    const unfoldIcon = screen.getByTestId('fold-state-icon-unfold');
    expect(
      screen.getByRole('button', {name: /preview for foo/}),
    ).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(unfoldIcon);
    expect(
      screen.getByRole('button', {name: /preview for foo/}),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(element).toHaveTextContent('target1');
    expect(element).toHaveTextContent('target2');
  });

  test('should call click handlers', () => {
    const handleReportImport = testing.fn();
    const handleTaskClone = testing.fn();
    const handleTaskDelete = testing.fn();
    const handleTaskDownload = testing.fn();
    const handleTaskEdit = testing.fn();
    const handleTaskResume = testing.fn();
    const handleTaskStart = testing.fn();
    const handleTaskStop = testing.fn();

    const gmp = createGmp();

    const {render} = rendererWith({
      gmp,
      capabilities: true,
      router: true,
      store: true,
    });
    render(
      <Table
        entities={[task, task2, task3]}
        entitiesCounts={counts}
        filter={filter}
        onReportImportClick={handleReportImport}
        onTaskCloneClick={handleTaskClone}
        onTaskDeleteClick={handleTaskDelete}
        onTaskDownloadClick={handleTaskDownload}
        onTaskEditClick={handleTaskEdit}
        onTaskResumeClick={handleTaskResume}
        onTaskStartClick={handleTaskStart}
        onTaskStopClick={handleTaskStop}
      />,
    );

    const startIcon = screen.getAllByTestId('start-icon')[0];
    expect(startIcon).toHaveAttribute('title', 'Start');
    fireEvent.click(startIcon);
    expect(handleTaskStart).toHaveBeenCalledWith(task);

    const resumeIcon = screen.getAllByTestId('resume-icon')[0];
    expect(resumeIcon).toHaveAttribute('title', 'Task is not stopped');
    fireEvent.click(resumeIcon);
    expect(handleTaskResume).not.toHaveBeenCalled();

    const deleteIcon = screen.getAllByTestId('trashcan-icon')[0];
    expect(deleteIcon).toHaveAttribute('title', 'Move Task to trashcan');
    fireEvent.click(deleteIcon);
    expect(handleTaskDelete).toHaveBeenCalledWith(task);

    const editIcon = screen.getAllByTestId('edit-icon')[0];
    expect(editIcon).toHaveAttribute('title', 'Edit Task');
    fireEvent.click(editIcon);
    expect(handleTaskEdit).toHaveBeenCalledWith(task);

    const cloneIcon = screen.getAllByTestId('clone-icon')[0];
    expect(cloneIcon).toHaveAttribute('title', 'Clone Task');
    fireEvent.click(cloneIcon);
    expect(handleTaskClone).toHaveBeenCalledWith(task);

    const exportIcon = screen.getAllByTestId('export-icon')[0];
    expect(exportIcon).toHaveAttribute('title', 'Export Task');
    fireEvent.click(exportIcon);
    expect(handleTaskDownload).toHaveBeenCalledWith(task);
  });
});
