/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React, {useEffect, useState} from 'react';
import {useNavigate} from 'react-router';
import Filter, {AUDIT_REPORTS_FILTER_FILTER} from 'gmp/models/filter';
import QueryFilter from 'gmp/models/filter/query-filter';
import {isActive} from 'gmp/models/task';
import {isDefined} from 'gmp/utils/identity';
import DashboardControlsContainer from 'web/components/dashboard/DashboardControlsContainer';
import {ReportIcon} from 'web/components/icon';
import ManualIcon from 'web/components/icon/ManualIcon';
import IconDivider from 'web/components/layout/IconDivider';
import PageTitle from 'web/components/layout/PageTitle';
import {
  USE_DEFAULT_RELOAD_INTERVAL,
  USE_DEFAULT_RELOAD_INTERVAL_ACTIVE,
} from 'web/components/loading/Reload';
import EntitiesPage from 'web/entities/EntitiesPage';
import withEntitiesContainer from 'web/entities/withEntitiesContainer';
import useTranslation from 'web/hooks/useTranslation';
import AuditReportsDashboard, {
  AUDIT_REPORTS_DASHBOARD_ID,
} from 'web/pages/reports/auditdashboard';
import AuditReportFilterDialog from 'web/pages/reports/AuditReportFilterDialog';
import AuditReportsTable from 'web/pages/reports/AuditReportTable';
import {ROUTES} from 'web/route-paths';
import {
  loadEntities,
  selector as entitiesSelector,
} from 'web/store/entities/auditreports';
import PropTypes from 'web/utils/prop-types';

const ToolBarIcons = () => {
  const [_] = useTranslation();
  return (
    <IconDivider>
      <ManualIcon
        anchor="using-and-managing-audit-reports"
        page="compliance-and-special-scans"
        title={_('Help: Audit Reports')}
      />
    </IconDivider>
  );
};

export const getAuditDeltaReportPath = (reportId, deltaReportId) =>
  ROUTES.auditReportDelta.url(reportId, deltaReportId);

const AuditReportListPage = ({filter, onFilterChanged, onDelete, ...props}) => {
  const [selectedDeltaReport, setSelectedDeltaReport] = useState();
  const [beforeSelectFilter, setBeforeSelectFilter] = useState();
  const navigate = useNavigate();
  const [_] = useTranslation();

  useEffect(() => {
    if (
      isDefined(selectedDeltaReport) &&
      (!isDefined(filter) ||
        filter.get('task_id') !== selectedDeltaReport.task.id)
    ) {
      // filter has changed. reset delta report selection
      setSelectedDeltaReport();
    }
  }, [filter, selectedDeltaReport]);

  const handleReportDeleteClick = onDelete;

  const handleReportDeltaSelect = report => {
    if (isDefined(selectedDeltaReport)) {
      onFilterChanged(beforeSelectFilter);

      void navigate(getAuditDeltaReportPath(selectedDeltaReport.id, report.id));
    } else {
      if (!isDefined(filter)) {
        filter = new Filter();
      }

      onFilterChanged(
        filter
          .copy()
          .set('first', 1) // reset to first page
          .set('task_id', report.task.id),
      );
      setSelectedDeltaReport(report);
      setBeforeSelectFilter(filter);
    }
  };

  return (
    <>
      <PageTitle title={_('Audit Reports')} />
      <EntitiesPage
        {...props}
        dashboard={() => (
          <AuditReportsDashboard
            filter={filter}
            onFilterChanged={onFilterChanged}
          />
        )}
        dashboardControls={() => (
          <DashboardControlsContainer
            dashboardId={AUDIT_REPORTS_DASHBOARD_ID}
          />
        )}
        filter={filter}
        filterEditDialog={AuditReportFilterDialog}
        filtersFilter={AUDIT_REPORTS_FILTER_FILTER}
        sectionIcon={<ReportIcon size="large" />}
        selectedDeltaReport={selectedDeltaReport}
        table={AuditReportsTable}
        title={_('Audit Reports')}
        toolBarIcons={ToolBarIcons}
        onFilterChanged={onFilterChanged}
        onReportDeleteClick={handleReportDeleteClick}
        onReportDeltaSelect={handleReportDeltaSelect}
      />
    </>
  );
};

AuditReportListPage.propTypes = {
  filter: PropTypes.filter,
  navigate: PropTypes.func.isRequired,
  onChanged: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onError: PropTypes.func.isRequired,
  onFilterChanged: PropTypes.func.isRequired,
};

const reportsReloadInterval = ({entities = []}) =>
  entities.some(entity => isActive(entity.report.scan_run_status))
    ? USE_DEFAULT_RELOAD_INTERVAL_ACTIVE
    : USE_DEFAULT_RELOAD_INTERVAL;

const FALLBACK_AUDIT_REPORT_LIST_FILTER = QueryFilter.fromString(
  'min_qod=1 report_compliance_levels=yniu sort-reverse=date first=1',
);

export default withEntitiesContainer('auditreport', {
  fallbackFilter: FALLBACK_AUDIT_REPORT_LIST_FILTER,
  entitiesSelector,
  loadEntities,
  reloadInterval: reportsReloadInterval,
})(AuditReportListPage);
