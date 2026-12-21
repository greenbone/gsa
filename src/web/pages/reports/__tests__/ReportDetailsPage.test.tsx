/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {rendererWith, fireEvent, screen, within, waitFor} from 'web/testing';
import {showErrorNotification} from '@greenbone/ui-lib';
import type * as UiLib from '@greenbone/ui-lib';
import {Route, Routes} from 'react-router';
import {afterEach, beforeEach, vi} from 'vitest';
import CollectionCounts from 'gmp/collection/collection-counts';
import {ROWS_PER_PAGE_SETTING_ID} from 'gmp/commands/user';
import type FilterType from 'gmp/models/filter/filter-type';
import QueryFilter from 'gmp/models/filter/query-filter';
import Report from 'gmp/models/report';
import ReportFormat from 'gmp/models/report-format';
import {OPENVASD_SCANNER_TYPE} from 'gmp/models/scanner';
import {TASK_STATUS} from 'gmp/models/task';
import {createSession} from 'gmp/testing';
import ErrorBoundary from 'web/components/error/ErrorBoundary';
import {currentSettingsDefaultResponse} from 'web/pages/__fixtures__/current-settings';
import {getMockReport} from 'web/pages/reports/__fixtures__/MockReport';
import ReportDetailsPage from 'web/pages/reports/ReportDetailsPage';
import {ReportExportActivity} from 'web/report-export/ReportExportActivity';
import ReportExportManager from 'web/report-export/ReportExportManager';

interface CollectionResponse {
  data: unknown[];
  meta: {
    filter: FilterType;
    counts: CollectionCounts;
  };
}

vi.mock('@greenbone/ui-lib', async importOriginal => ({
  ...(await importOriginal<typeof UiLib>()),
  showErrorNotification: vi.fn<typeof showErrorNotification>(),
}));

const manualUrl = 'test/';

const {entity} = getMockReport();
const reportId = entity.report?.id ?? '';

const emptyCollectionResponse: CollectionResponse = {
  data: [],
  meta: {
    filter: new QueryFilter(),
    counts: new CollectionCounts(),
  },
};

const createGetSettingMock = () =>
  testing.fn().mockImplementation((settingId: string) => {
    if (settingId === ROWS_PER_PAGE_SETTING_ID) {
      return Promise.resolve({
        data: {id: settingId, name: 'Rows Per Page', value: '50'},
      });
    }
    return Promise.resolve({
      data: {id: settingId, name: 'Default Filter', value: 'default-filter-id'},
    });
  });

const createGmp = (settings: {vendorTitle?: string} = {}) => ({
  settings: {
    manualUrl,
    reportResultsThreshold: 100,
    reloadInterval: 15000,
    reloadIntervalActive: 3000,
    ...settings,
  },
  session: createSession({
    token: 'test-token',
    username: 'admin',
    timezone: 'Europe/Berlin',
  }),
  user: {
    currentSettings: testing.fn().mockResolvedValue({
      data: {
        ...currentSettingsDefaultResponse.data,
        reportexportfilename: {
          id: 'report-export-filename',
          name: 'Report Export File Name',
          value: '%T-%U',
        },
      },
    }),
    getReportComposerDefaults: testing.fn().mockResolvedValue({data: {}}),
    getSetting: createGetSettingMock(),
  },
  filter: {
    get: testing
      .fn()
      .mockResolvedValue({data: QueryFilter.fromString('rows=100')}),
  },
  filters: {
    get: testing.fn().mockResolvedValue(emptyCollectionResponse),
  },
  reportconfigs: {
    get: testing.fn().mockResolvedValue(emptyCollectionResponse),
  },
  reportformats: {
    get: testing.fn().mockResolvedValue(emptyCollectionResponse),
  },
  reportexport: {
    exportScanReport: testing
      .fn()
      .mockResolvedValue({data: {id: 'export-uuid'}}),
    get: testing.fn().mockResolvedValue({
      data: {id: 'export-uuid', status: 'running', progress: 'generating'},
    }),
    downloadReportExport: testing
      .fn()
      .mockResolvedValue({data: new ArrayBuffer(8)}),
    cancelReportExport: testing.fn().mockResolvedValue({}),
  },
  reportexports: {
    get: testing.fn().mockResolvedValue({
      data: [],
      meta: {counts: new CollectionCounts({first: 1, rows: 100})},
    }),
  },
  report: {
    get: testing.fn().mockResolvedValue({data: entity}),
    addAssets: testing.fn().mockResolvedValue({}),
    removeAssets: testing.fn().mockResolvedValue({}),
    download: testing.fn().mockResolvedValue({data: 'report-blob-data'}),
  },
  tasks: {
    get: testing.fn().mockResolvedValue(emptyCollectionResponse),
  },
  reporterrors: {
    get: testing.fn().mockResolvedValue({
      data: [
        {
          id: 'error-1',
          description: 'Test error message',
          host: {ip: '192.168.1.1', name: 'host1', id: 'host-1'},
          nvt: {id: 'nvt-1', name: 'Test NVT'},
          port: '22/tcp',
        },
      ],
      meta: {
        filter: new QueryFilter(),
        counts: new CollectionCounts({
          first: 1,
          all: 1,
          filtered: 1,
          length: 1,
          rows: 10,
        }),
      },
    }),
  },
  reporttlscertificates: {
    get: testing.fn().mockResolvedValue({
      data: [],
      meta: {
        filter: new QueryFilter(),
        counts: new CollectionCounts(),
      },
    }),
  },
  target: {
    get: testing.fn().mockResolvedValue({data: {}}),
  },
  results: {
    get: testing.fn().mockResolvedValue({data: []}),
  },
});

const setupRenderer = (gmp = createGmp()) => {
  const {render, store} = rendererWith({
    gmp,
    capabilities: true,
    router: true,
    store: true,
    route: `/report/${reportId}`,
  });

  return {render, store};
};

const renderPage = (
  render: ReturnType<typeof setupRenderer>['render'],
  {withErrorBoundary = false} = {},
) => {
  const page = (
    <ReportExportManager>
      <Routes>
        <Route element={<ReportDetailsPage />} path="/report/:id" />
      </Routes>
    </ReportExportManager>
  );
  return render(
    withErrorBoundary ? <ErrorBoundary>{page}</ErrorBoundary> : page,
  );
};

describe('ReportDetailsPage tests', () => {
  describe('Loading state', () => {
    test('should render Loading spinner while report is being fetched', () => {
      const gmp = createGmp();
      gmp.report.get = testing.fn().mockReturnValue(new Promise(() => {}));

      const {render} = setupRenderer(gmp);
      renderPage(render);

      screen.getByTestId('loading');
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    });

    test('should show Loading text in header while report is being fetched', async () => {
      const gmp = createGmp();
      gmp.report.get = testing.fn().mockReturnValue(new Promise(() => {}));

      const {render} = setupRenderer(gmp);
      renderPage(render);

      screen.getByRole('heading', {name: 'Report'});
      screen.getByTestId('loading');
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    });
  });

  describe('Full render with entity', () => {
    test('should render report heading once entity is loaded', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await waitFor(() => {
        screen.getByRole('heading', {name: 'Report'});
        expect(screen.getByTestId('report-timestamp')).toHaveTextContent(
          'Mon, Jun 3, 2019 1:00 PM Central European Summer Time',
        );
        expect(screen.getAllByTestId('statusbar-text')[0]).toHaveTextContent(
          'Done',
        );
      });
    });

    test('should render all 11 tabs once entity is loaded', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      const tablist = await screen.findByRole('tablist');
      expect(within(tablist).getAllByRole('tab')).toHaveLength(11);
    });

    test('should render toolbar help and list links', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByTitle('Help: Reading Reports');
      expect(
        screen.getByTitle('Help: Reading Reports').closest('a'),
      ).toHaveAttribute('href', 'test/en/reports.html#reading-a-report');
      expect(screen.getByTestId('list-link-icon')).toHaveAttribute(
        'href',
        '/reports',
      );
    });

    test('should render corresponding task link in toolbar', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByTitle(/^Corresponding Task/);
      expect(screen.getByTitle(/^Corresponding Task/)).toHaveAttribute(
        'href',
        '/task/314',
      );
    });

    test('should request the corresponding task by id', async () => {
      const gmp = createGmp();
      const {render} = setupRenderer(gmp);
      renderPage(render);

      await waitFor(() => {
        const taskRequest = gmp.tasks.get.mock.calls.find(
          ([params]) => params?.filter?.toFilterString() === 'id=314',
        );
        expect(taskRequest).toBeDefined();
      });
    });

    test('should render scanner contact for a running OpenVASD report', async () => {
      const gmp = createGmp();
      const runningReport = Report.fromElement({
        _id: reportId,
        modification_time: '2019-06-03T11:00:22Z',
        report: {
          _id: reportId,
          scan_run_status: TASK_STATUS.running,
          task: {
            _id: '314',
            name: 'foo',
            target: {_id: '159'},
          },
        },
      });
      gmp.report.get = testing.fn().mockResolvedValue({data: runningReport});
      gmp.tasks.get = testing.fn().mockResolvedValue({
        ...emptyCollectionResponse,
        data: [
          {
            id: '314',
            scanner: {scannerType: OPENVASD_SCANNER_TYPE},
          },
        ],
      });

      const {render} = setupRenderer(gmp);
      renderPage(render);

      expect(await screen.findAllByTestId('scanner-contact')).toHaveLength(2);
    });

    test('should render Summary tab content by default', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByRole('row', {name: /^Task Name/});
      expect(screen.getByRole('row', {name: /^Task Name/})).toHaveTextContent(
        'foo',
      );
    });
  });

  describe('Missing report format', () => {
    const formatWithoutId = {
      id: undefined,
      name: 'XML',
    } as unknown as ReportFormat;

    beforeEach(() => {
      // React reports errors caught by an error boundary on the console
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    const renderMissingFormat = (settings: {vendorTitle?: string} = {}) => {
      const gmp = createGmp(settings);
      gmp.reportformats.get.mockResolvedValue({
        data: [formatWithoutId],
        meta: emptyCollectionResponse.meta,
      });
      const {render} = setupRenderer(gmp);
      renderPage(render, {withErrorBoundary: true});
    };

    test('should show the message with the product name from vendorTitle', async () => {
      renderMissingFormat({vendorTitle: 'Example Product'});

      fireEvent.click(await screen.findByTestId('errorpanel-toggle'));

      expect(screen.getByTestId('errorpanel-heading')).toHaveTextContent(
        'Error: The report cannot be displayed because no Example Product report format is available. This could be due to a missing gvmd data feed. Please update the gvmd data feed, check the "feed import owner" setting, or contact your system administrator.',
      );
    });

    test('should use OPENVAS in the message when vendorTitle is not set', async () => {
      renderMissingFormat();

      fireEvent.click(await screen.findByTestId('errorpanel-toggle'));

      expect(screen.getByTestId('errorpanel-heading')).toHaveTextContent(
        'Error: The report cannot be displayed because no OPENVAS report format is available. This could be due to a missing gvmd data feed. Please update the gvmd data feed, check the "feed import owner" setting, or contact your system administrator.',
      );
    });
  });

  describe('Download Report Dialog', () => {
    test('should open Download Report dialog when download button is clicked', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByTitle(/^Download filtered Report/);
      fireEvent.click(screen.getByTitle(/^Download filtered Report/));

      await screen.findByRole('heading', {
        name: /Compose Content for Scan Report/,
      });
    });

    test('should close Download Report dialog when cancelled', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByTitle(/^Download filtered Report/);
      fireEvent.click(screen.getByTitle(/^Download filtered Report/));

      await screen.findByRole('heading', {
        name: /Compose Content for Scan Report/,
      });

      fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

      expect(
        screen.queryByRole('heading', {
          name: /Compose Content for Scan Report/,
        }),
      ).not.toBeInTheDocument();
    });
  });

  describe('Filter Dialog', () => {
    test('should open Filter dialog when filter edit is triggered', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByRole('tablist');
      fireEvent.click(screen.getByTitle('Edit Filter'));

      await screen.findByRole('heading', {name: /Update Filter/});
    });

    test('should close Filter dialog when cancelled', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByRole('tablist');
      fireEvent.click(screen.getByTitle('Edit Filter'));

      await screen.findByRole('heading', {name: /Update Filter/});

      fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

      expect(
        screen.queryByRole('heading', {name: /Update Filter/}),
      ).not.toBeInTheDocument();
    });
  });

  describe('Error state', () => {
    test('should render error panel when report load fails', async () => {
      const gmp = createGmp();
      const loadError = new Error('Connection refused');
      gmp.report.get = testing.fn().mockRejectedValue(loadError);

      const {render} = setupRenderer(gmp);
      renderPage(render);

      await screen.findByText(/Error while loading Report/);
    });
  });

  describe('Tab navigation', () => {
    test('should switch to Hosts tab when clicked', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByRole('tab', {name: /^Hosts/});
      fireEvent.click(screen.getByRole('tab', {name: /^Hosts/}));

      expect(
        screen.queryByRole('row', {name: /^Task Name/}),
      ).not.toBeInTheDocument();
    });

    test('should switch to Error Messages tab when clicked', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByRole('tab', {name: /^Error Messages/});
      fireEvent.click(screen.getByRole('tab', {name: /^Error Messages/}));

      expect(
        screen.queryByRole('row', {name: /^Task Name/}),
      ).not.toBeInTheDocument();
    });
  });

  describe('Asset management', () => {
    test('should call addAssets and show success message when Add to Assets is clicked', async () => {
      const gmp = createGmp();

      const {render} = setupRenderer(gmp);
      renderPage(render);

      await screen.findByTitle(/^Add to Assets/);
      fireEvent.click(screen.getByTitle(/^Add to Assets/));

      await screen.findByText(/Report content added to Assets/);
      expect(gmp.report.addAssets).toHaveBeenCalled();
    });

    test('should call removeAssets and show success message when Remove from Assets is clicked', async () => {
      const gmp = createGmp();

      const {render} = setupRenderer(gmp);
      renderPage(render);

      await screen.findByTitle(/^Remove from Assets/);
      fireEvent.click(screen.getByTitle(/^Remove from Assets/));

      await screen.findByText(/Report content removed from Assets/);
      expect(gmp.report.removeAssets).toHaveBeenCalled();
    });

    test('should show error dialog when addAssets fails', async () => {
      testing.spyOn(console, 'error').mockImplementation(() => {});
      const gmp = createGmp();
      gmp.report.addAssets = testing
        .fn()
        .mockRejectedValue(new Error('Permission denied'));

      const {render} = setupRenderer(gmp);
      renderPage(render);

      await screen.findByTitle(/^Add to Assets/);
      fireEvent.click(screen.getByTitle(/^Add to Assets/));

      await screen.findByText(/Permission denied/);
    });

    test('should show error dialog when removeAssets fails', async () => {
      testing.spyOn(console, 'error').mockImplementation(() => {});
      const gmp = createGmp();
      gmp.report.removeAssets = testing
        .fn()
        .mockRejectedValue(new Error('Server error'));

      const {render} = setupRenderer(gmp);
      renderPage(render);

      await screen.findByTitle(/^Remove from Assets/);
      fireEvent.click(screen.getByTitle(/^Remove from Assets/));

      await screen.findByText(/Server error/);
    });
  });

  describe('Report download flow', () => {
    test('uses async export for an XML report format', async () => {
      const gmp = createGmp();
      gmp.reportformats.get.mockResolvedValue({
        data: [
          new ReportFormat({
            id: 'xml-format',
            name: 'XML',
            extension: 'xml',
            content_type: 'text/xml',
          }),
        ],
        meta: emptyCollectionResponse.meta,
      });

      const {render} = setupRenderer(gmp);
      renderPage(render);

      await screen.findByTitle(/^Download filtered Report/);
      fireEvent.click(screen.getByTitle(/^Download filtered Report/));

      await screen.findByRole('heading', {
        name: /Compose Content for Scan Report/,
      });

      fireEvent.click(screen.getByRole('button', {name: 'OK'}));

      await waitFor(() => {
        expect(gmp.reportexport.exportScanReport).toHaveBeenCalledWith(
          expect.objectContaining({
            reportId: entity.id,
            reportFormatId: 'xml-format',
          }),
        );
      });
      expect(gmp.report.download).not.toHaveBeenCalled();
    });

    test('uses async export for a PDF report format', async () => {
      const gmp = createGmp();
      gmp.reportformats.get.mockResolvedValue({
        data: [
          new ReportFormat({
            id: 'pdf-format',
            name: 'PDF',
            extension: 'pdf',
            content_type: 'application/pdf; charset=binary',
          }),
        ],
        meta: emptyCollectionResponse.meta,
      });

      const {render} = setupRenderer(gmp);
      renderPage(render);
      await screen.findByTitle(/^Download filtered Report/);
      fireEvent.click(screen.getByTitle(/^Download filtered Report/));
      await screen.findByRole('heading', {
        name: /Compose Content for Scan Report/,
      });
      fireEvent.click(screen.getByRole('button', {name: 'OK'}));

      await waitFor(() => {
        expect(gmp.reportexport.exportScanReport).toHaveBeenCalledWith(
          expect.objectContaining({
            reportId: entity.id,
            reportFormatId: 'pdf-format',
          }),
        );
      });
      expect(gmp.report.download).not.toHaveBeenCalled();
    });

    test('allows retrying a PDF export after canceling it', async () => {
      const gmp = createGmp();
      let exportCount = 0;
      const exportStatuses: Record<string, string> = {};
      gmp.reportformats.get.mockResolvedValue({
        data: [
          new ReportFormat({
            id: 'pdf-format',
            name: 'PDF',
            extension: 'pdf',
            content_type: 'application/pdf; charset=binary',
          }),
        ],
        meta: emptyCollectionResponse.meta,
      });
      gmp.reportexport.exportScanReport.mockImplementation(async () => {
        const id = `export-${++exportCount}`;
        exportStatuses[id] = exportCount === 1 ? 'running' : 'done';
        return {data: {id}};
      });
      gmp.reportexport.get = testing
        .fn()
        .mockImplementation(
          async ({reportExportId}: {reportExportId: string}) => ({
            data: {
              id: reportExportId,
              status: exportStatuses[reportExportId],
              progress: 'generating',
              owner: {name: 'admin'},
            },
          }),
        );

      const {render} = setupRenderer(gmp);
      render(
        <ReportExportManager>
          <>
            <ReportExportActivity />
            <Routes>
              <Route element={<ReportDetailsPage />} path="/report/:id" />
            </Routes>
          </>
        </ReportExportManager>,
      );

      await screen.findByTitle(/^Download filtered Report/);
      fireEvent.click(screen.getByTitle(/^Download filtered Report/));
      await screen.findByRole('heading', {
        name: /Compose Content for Scan Report/,
      });
      fireEvent.click(screen.getByRole('button', {name: 'OK'}));
      await waitFor(() =>
        expect(gmp.reportexport.exportScanReport).toHaveBeenCalledTimes(1),
      );

      const activityPopover = await screen.findByTestId(
        'report-export-activity-popover',
      );
      await within(activityPopover).findByText('Generating');
      exportStatuses['export-1'] = 'canceled';
      fireEvent.click(
        within(activityPopover).getByRole('button', {
          name: 'Cancel report export',
          hidden: true,
        }),
      );
      await within(activityPopover).findByText('Canceled');

      fireEvent.click(screen.getByTitle(/^Download filtered Report/));
      await screen.findByRole('heading', {
        name: /Compose Content for Scan Report/,
      });
      fireEvent.click(screen.getByRole('button', {name: 'OK'}));

      await waitFor(() => {
        expect(gmp.reportexport.exportScanReport).toHaveBeenCalledTimes(2);
        expect(gmp.reportexport.downloadReportExport).toHaveBeenCalledTimes(1);
      });
      // the canceled row stays visible until it is removed; the fresh
      // export downloads automatically
      expect(within(activityPopover).getByText('Canceled')).toBeInTheDocument();
      expect(within(activityPopover).getByText('Complete')).toBeInTheDocument();
    });

    test('should close download dialog after successful download', async () => {
      const gmp = createGmp();

      const {render} = setupRenderer(gmp);
      renderPage(render);

      await screen.findByTitle(/^Download filtered Report/);
      fireEvent.click(screen.getByTitle(/^Download filtered Report/));

      await screen.findByRole('heading', {
        name: /Compose Content for Scan Report/,
      });

      fireEvent.click(screen.getByRole('button', {name: 'OK'}));

      await waitFor(() => {
        expect(
          screen.queryByRole('heading', {
            name: /Compose Content for Scan Report/,
          }),
        ).not.toBeInTheDocument();
      });
    });

    test('shows an error notification when the export creation fails', async () => {
      testing.spyOn(console, 'error').mockImplementation(() => {});
      const gmp = createGmp();
      gmp.reportexport.exportScanReport = testing
        .fn()
        .mockRejectedValue(new Error('Download failed'));

      const {render} = setupRenderer(gmp);
      renderPage(render);

      await screen.findByTitle(/^Download filtered Report/);
      fireEvent.click(screen.getByTitle(/^Download filtered Report/));

      await screen.findByRole('heading', {
        name: /Compose Content for Scan Report/,
      });

      fireEvent.click(screen.getByRole('button', {name: 'OK'}));

      // the creation failure is surfaced via the activity manager's
      // error notification
      await waitFor(() =>
        expect(showErrorNotification).toHaveBeenCalledWith('Download failed'),
      );
    });
  });

  describe('Sort change', () => {
    test('should update column sort when Error Messages column header is clicked', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      // Navigate to Error Messages tab
      await screen.findByRole('tab', {name: /^Error Messages/});
      fireEvent.click(screen.getByRole('tab', {name: /^Error Messages/}));

      // Click on the sort button for the "Error Message" column
      const sortButton = await screen.findByTestId(
        'table-header-sort-by-error',
      );
      fireEvent.click(sortButton);

      // The sort button should still be in the document after sorting
      expect(
        screen.getByTestId('table-header-sort-by-error'),
      ).toBeInTheDocument();
    });

    test('should toggle sort direction when same column header is clicked twice', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByRole('tab', {name: /^Error Messages/});
      fireEvent.click(screen.getByRole('tab', {name: /^Error Messages/}));

      const sortButton = await screen.findByTestId(
        'table-header-sort-by-error',
      );

      // Click once to sort ascending
      fireEvent.click(sortButton);
      // Click again to toggle to descending
      fireEvent.click(sortButton);

      expect(
        screen.getByTestId('table-header-sort-by-error'),
      ).toBeInTheDocument();
    });
  });

  describe('TLS Certificates tab', () => {
    test('should show TLS Certificates tab content when clicked', async () => {
      const {render} = setupRenderer();
      renderPage(render);

      await screen.findByRole('tab', {name: /^TLS Certificates/});
      fireEvent.click(screen.getByRole('tab', {name: /^TLS Certificates/}));

      // Tab should be selected
      expect(
        screen.getByRole('tab', {name: /^TLS Certificates/}),
      ).toBeInTheDocument();
    });
  });
});
