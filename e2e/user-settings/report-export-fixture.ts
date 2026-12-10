/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type Page} from 'e2e/fixtures';
import {
  commandIs,
  expect,
  fulfillXml,
  postFields,
  xml,
} from 'e2e/user-settings/settings-helpers';

export const openReportExportFixture = async (page: Page) => {
  const reportId = '28830e3f-2f8a-4fe9-83ea-22fd66240732';
  const formatId = 'd5da9f83-ea31-4a7e-b465-8084a2cd2d9c';
  const exportId = '68130b8d-ff01-4571-880f-5ddfb6940204';
  await page.route(
    url =>
      commandIs(url, 'get_report') &&
      url.searchParams.get('report_id') === reportId,
    route =>
      fulfillXml(
        route,
        xml({
          get_report: {
            get_reports_response: {
              '@_status': '200',
              report: {
                '@_id': reportId,
                creation_time: '2020-01-01T12:00:00Z',
                modification_time: '2020-01-01T12:00:00Z',
                report: {
                  '@_id': reportId,
                  scan_run_status: 'Done',
                  scan_start: '2020-01-01T12:00:00Z',
                  scan_end: '2020-01-01T12:01:00Z',
                  task: {name: 'E2E filename report'},
                  results: '',
                  result_count: {filtered: '0', full: '0'},
                },
              },
            },
          },
        }),
      ),
  );
  await page.route(
    url => commandIs(url, 'get_report_formats'),
    route =>
      fulfillXml(
        route,
        xml({
          get_report_formats: {
            get_report_formats_response: {
              '@_status': '200',
              report_format: {
                '@_id': formatId,
                name: 'XML',
                extension: 'xml',
                content_type: 'application/xml',
                active: '1',
                report_type: 'scan',
              },
            },
          },
        }),
      ),
  );
  await page.route('**/gmp', async route => {
    const form = await postFields(route.request());
    if (
      form?.get('cmd') !== 'export_scan_report' ||
      form.get('report_id') !== reportId
    ) {
      await route.fallback();
      return;
    }
    expect(form.get('format_id')).toBe(formatId);
    await fulfillXml(
      route,
      `<export_scan_report><export_scan_report_response id="${exportId}" status="202"/></export_scan_report>`,
    );
  });
  await page.route(
    url =>
      commandIs(url, 'get_report_export') &&
      url.searchParams.get('report_export_id') === exportId,
    route =>
      fulfillXml(
        route,
        `<get_report_export><get_report_exports_response status="200"><report_export id="${exportId}"><status>done</status><extension>xml</extension><content_type>application/xml</content_type></report_export></get_report_exports_response></get_report_export>`,
      ),
  );
  await page.route(
    url =>
      commandIs(url, 'download_report_export') &&
      url.searchParams.get('report_export_id') === exportId,
    route => route.fulfill({contentType: 'application/xml', body: '<report/>'}),
  );
  await page.goto(`/report/${reportId}`);
};
