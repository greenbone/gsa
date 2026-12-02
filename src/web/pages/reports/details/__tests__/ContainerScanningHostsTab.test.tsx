/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test, testing} from '@gsa/testing';
import {rendererWith, screen, within} from 'web/testing';
import CollectionCounts from 'gmp/collection/collection-counts';
import QueryFilter from 'gmp/models/filter/query-filter';
import ReportHost from 'gmp/models/report/host';
import {SEVERITY_RATING_CVSS_3} from 'gmp/utils/severity';
import {mockReportHosts} from 'web/pages/reports/__fixtures__/MockReport';
import ContainerScanningHostsTab from 'web/pages/reports/details/host/ContainerScanningHostsTab';

const filter = QueryFilter.fromString(
  'apply_overrides=0 levels=hml rows=2 min_qod=70 first=1 sort-reverse=severity',
);
const gmp = {
  settings: {
    severityRating: SEVERITY_RATING_CVSS_3,
  },
};

const mockHosts = mockReportHosts;
const mockHostsCounts = new CollectionCounts({
  all: 2,
  filtered: 2,
  first: 1,
  rows: 2,
  length: 2,
});

describe('Container Scanning Hosts Tab tests', () => {
  test('should sort images by hostname details', () => {
    const hosts = [
      ReportHost.fromElement({
        ip: 'sha256:first',
        hostname: 'a.example.com',
        detail: [{name: 'hostname', value: 'z-image:latest'}],
      }),
      ReportHost.fromElement({
        ip: 'sha256:second',
        hostname: 'z.example.com',
        detail: [{name: 'hostname', value: 'a-image:latest'}],
      }),
    ];
    const {render} = rendererWith({gmp});

    render(
      <ContainerScanningHostsTab
        counts={mockHostsCounts}
        filter={filter}
        hosts={hosts}
        sortField="hostname"
        sortReverse={false}
        onSortChange={testing.fn()}
      />,
    );

    const rows = within(screen.getByRole('table'))
      .getAllByRole('row')
      .filter(row => within(row).queryAllByRole('cell').length > 0);
    expect(within(rows[0]).getByText('a-image:latest')).toBeInTheDocument();
    expect(within(rows[1]).getByText('z-image:latest')).toBeInTheDocument();
  });

  test('should render Container Scanning Hosts Tab', () => {
    const onSortChange = testing.fn();
    const {render} = rendererWith({
      gmp,
      capabilities: true,
    });
    render(
      <ContainerScanningHostsTab
        counts={mockHostsCounts}
        filter={filter}
        hosts={mockHosts}
        isUpdating={false}
        sortField={'severity'}
        sortReverse={true}
        onSortChange={sortField => onSortChange('hosts', sortField)}
      />,
    );
    // Table
    const table = screen.getByRole('table');
    // Headings - Use getAllByRole for headers that may appear more than once
    const columnHeaders = within(table).getAllByRole('columnheader');
    expect(columnHeaders.some(th => /Image/i.exec(th.textContent))).toBe(true);
    expect(columnHeaders.some(th => /OS/i.exec(th.textContent))).toBe(true);
    // CVSSv3 shows Critical column
    expect(columnHeaders.some(th => /Critical/i.exec(th.textContent))).toBe(
      true,
    );
    expect(columnHeaders.some(th => /High/i.exec(th.textContent))).toBe(true);
    expect(columnHeaders.some(th => /Medium/i.exec(th.textContent))).toBe(true);
    expect(columnHeaders.some(th => /Low/i.exec(th.textContent))).toBe(true);
    expect(columnHeaders.some(th => /Log/i.exec(th.textContent))).toBe(true);
    expect(columnHeaders.some(th => /False Pos\./i.exec(th.textContent))).toBe(
      true,
    );
    expect(columnHeaders.some(th => /Total/i.exec(th.textContent))).toBe(true);
    expect(columnHeaders.some(th => /Severity/i.exec(th.textContent))).toBe(
      true,
    );

    // Find all rows (excluding header)
    const allRows = within(table).getAllByRole('row');
    // Filter out header row by checking for cells
    const dataRows = allRows.filter(
      row => within(row).queryAllByRole('cell').length > 0,
    );

    // Row assertions by cell content, not index
    // Row with IP '123.456.78.910'
    const firstRow = dataRows.find(row => within(row).queryByText('foo.bar'));
    expect(firstRow).toBeTruthy();
    if (firstRow) {
      const cells = within(firstRow).getAllByRole('cell');
      expect(cells.some(cell => cell.textContent === '1')).toBe(true); // Critical
      expect(cells.some(cell => cell.textContent === '14')).toBe(true); // High
      expect(cells.some(cell => cell.textContent === '30')).toBe(true); // Medium
      expect(cells.some(cell => cell.textContent === '5')).toBe(true); // Low
      expect(cells.some(cell => cell.textContent === '0')).toBe(true); // Log
      expect(cells.some(cell => cell.textContent === '1')).toBe(true); // False Positive
      expect(cells.some(cell => cell.textContent === '50')).toBe(true); // Total
      expect(
        screen
          .getAllByTestId('progressbar-box')
          .some(bar => bar.textContent?.includes('10.0 (Critical)')),
      ).toBe(true);
    }

    const secondRow = dataRows.find(row =>
      within(row).queryByText('lorem.ipsum'),
    );
    expect(secondRow).toBeTruthy();
    if (secondRow) {
      const cells = within(secondRow).getAllByRole('cell');
      expect(cells.some(cell => cell.textContent === '0')).toBe(true); // Critical
      expect(cells.some(cell => cell.textContent === '5')).toBe(true); // High
      expect(cells.some(cell => cell.textContent === '30')).toBe(true); // Medium
      expect(cells.some(cell => cell.textContent === '0')).toBe(true); // Low
      expect(cells.some(cell => cell.textContent === '5')).toBe(true); // Log (another 5)
      expect(cells.some(cell => cell.textContent === '0')).toBe(true); // False Positive
      expect(cells.some(cell => cell.textContent === '40')).toBe(true); // Total
      expect(
        screen
          .getAllByTestId('progressbar-box')
          .some(bar => bar.textContent?.includes('5.0 (Medium)')),
      ).toBe(true);
    }

    // Filter
    expect(
      screen.getByText(
        '(Applied filter: apply_overrides=0 levels=hml rows=2 min_qod=70 first=1 sort-reverse=severity)',
      ),
    ).toBeInTheDocument();

    // Pagination - Check that pagination controls are present (both top and bottom)
    expect(screen.getAllByText('1 - 2 of 2')).toHaveLength(2);
    expect(screen.getAllByTestId('first-icon')).toHaveLength(2);
    expect(screen.getAllByTestId('previous-icon')).toHaveLength(2);
    expect(screen.getAllByTestId('next-icon')).toHaveLength(2);
    expect(screen.getAllByTestId('last-icon')).toHaveLength(2);
  });
});
