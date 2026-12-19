/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useEffect, useRef} from 'react';
import {useLocation} from 'react-router';
import {TASKS_FILTER_FILTER} from 'gmp/models/filter';
import QueryFilter from 'gmp/models/filter/query-filter';
import type Task from 'gmp/models/task';
import DashboardControlsContainer from 'web/components/dashboard/DashboardControlsContainer';
import {TaskIcon} from 'web/components/icon';
import PageTitle from 'web/components/layout/PageTitle';
import {
  USE_DEFAULT_RELOAD_INTERVAL,
  USE_DEFAULT_RELOAD_INTERVAL_ACTIVE,
} from 'web/components/loading/Reload';
import EntitiesPage from 'web/entities/EntitiesPage';
import withEntitiesContainer, {
  type WithEntitiesContainerComponentProps,
} from 'web/entities/withEntitiesContainer';
import useCapabilities from 'web/hooks/useCapabilities';
import useTranslation from 'web/hooks/useTranslation';
import TaskDashboard, {TASK_DASHBOARD_ID} from 'web/pages/tasks/dashboard';
import TaskToolBarIcons from 'web/pages/tasks/icons/TaskListPageToolBarIcons';
import TaskComponent from 'web/pages/tasks/TaskComponent';
import TaskFilterDialog from 'web/pages/tasks/TaskFilterDialog';
import TaskTable from 'web/pages/tasks/TaskTable';
import {
  loadEntities,
  selector as entitiesSelector,
} from 'web/store/entities/tasks';

type TaskListPageProps = WithEntitiesContainerComponentProps<Task>;

interface TaskEntitiesPageProps {
  onAdvancedTaskWizardClick?: () => void;
  onImportTaskCreateClick?: () => void;
  onModifyTaskWizardClick?: () => void;
  onNewAgentTaskClick?: () => void;
  onNewContainerImageTaskClick?: () => void;
  onNewWebApplicationTaskClick?: () => void;
  onReportImportClick?: (task: Task) => void;
  onTaskCloneClick?: (task: Task) => void;
  onTaskCreateClick?: () => void;
  onTaskDeleteClick?: (task: Task) => void;
  onTaskDownloadClick?: (task: Task) => void;
  onTaskEditClick?: (task: Task) => void;
  onTaskResumeClick?: (task: Task) => void;
  onTaskStartClick?: (task: Task) => void;
  onTaskStopClick?: (task: Task) => void;
  onTaskWizardClick?: () => void;
}

const AutoOpenNewTask = ({create}: {create: () => void}) => {
  const location = useLocation();
  const capabilities = useCapabilities();
  const mayCreate = capabilities.mayCreate('task');
  const opened = useRef(false);
  useEffect(() => {
    if (
      !opened.current &&
      mayCreate &&
      new URLSearchParams(location.search).get('new') === '1'
    ) {
      opened.current = true;
      create();
    }
  }, [create, location.search, mayCreate]);
  return null;
};

const TaskListPage = ({
  filter,
  onFilterChanged,
  onChanged,
  onDownloaded,
  onError,
  ...props
}: TaskListPageProps) => {
  const [_] = useTranslation();
  return (
    <TaskComponent
      onAdvancedTaskWizardSaved={onChanged}
      onCloneError={onError}
      onCloned={onChanged}
      onCreated={onChanged}
      onDeleteError={onError}
      onDeleted={onChanged}
      onDownloadError={onError}
      onDownloaded={onDownloaded}
      onImportTaskCreated={onChanged}
      onImportTaskSaved={onChanged}
      onModifyTaskWizardSaved={onChanged}
      onReportImported={onChanged}
      onResumeError={onError}
      onResumed={onChanged}
      onSaved={onChanged}
      onStartError={onError}
      onStarted={onChanged}
      onStopError={onError}
      onStopped={onChanged}
      onTaskWizardSaved={onChanged}
    >
      {({
        clone,
        create,
        createImportTask,
        delete: deleteFunc,
        download,
        edit,
        start,
        stop,
        resume,
        reportImport,
        advancedTaskWizard,
        modifyTaskWizard,
        taskWizard,
        onNewAgentTaskClick,
        onNewContainerImageTaskClick,
        onNewWebApplicationTaskClick,
      }) => (
        <>
          <PageTitle title={_('Tasks')} />
          <AutoOpenNewTask create={create} />
          <EntitiesPage<Task, TaskEntitiesPageProps>
            {...props}
            dashboard={() => (
              <TaskDashboard
                filter={filter}
                onFilterChanged={onFilterChanged}
              />
            )}
            dashboardControls={() => (
              <DashboardControlsContainer dashboardId={TASK_DASHBOARD_ID} />
            )}
            filter={filter}
            filterEditDialog={TaskFilterDialog}
            filtersFilter={TASKS_FILTER_FILTER}
            sectionIcon={<TaskIcon size="large" />}
            table={TaskTable}
            title={_('Tasks')}
            toolBarIcons={TaskToolBarIcons}
            onAdvancedTaskWizardClick={advancedTaskWizard}
            onError={onError}
            onFilterChanged={onFilterChanged}
            onImportTaskCreateClick={createImportTask}
            onModifyTaskWizardClick={modifyTaskWizard}
            onNewAgentTaskClick={onNewAgentTaskClick}
            onNewContainerImageTaskClick={onNewContainerImageTaskClick}
            onNewWebApplicationTaskClick={onNewWebApplicationTaskClick}
            onReportImportClick={reportImport}
            onTaskCloneClick={clone}
            onTaskCreateClick={create}
            onTaskDeleteClick={deleteFunc}
            onTaskDownloadClick={download}
            onTaskEditClick={edit}
            onTaskResumeClick={resume}
            onTaskStartClick={start}
            onTaskStopClick={stop}
            onTaskWizardClick={taskWizard}
          />
        </>
      )}
    </TaskComponent>
  );
};

export const taskReloadInterval = ({entities = []}: {entities: Task[]}) =>
  entities.some(task => task.isActive())
    ? USE_DEFAULT_RELOAD_INTERVAL_ACTIVE
    : USE_DEFAULT_RELOAD_INTERVAL;

// O dialogo de filtro desta pagina oferece o campo QoD, mas a lista nao
// declarava filtro padrao — o campo abria vazio. Alinha com as demais telas.
const fallbackFilter = QueryFilter.fromString(
  'min_qod=1 sort=name first=1 rows=10',
);

export default withEntitiesContainer('task', {
  entitiesSelector,
  loadEntities,
  fallbackFilter,
  reloadInterval: taskReloadInterval,
})(TaskListPage);
