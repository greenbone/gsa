/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {act, rendererWith} from 'web/testing';
import {waitFor, screen} from '@testing-library/react';
import CollectionCounts from 'gmp/collection/collection-counts';
import QueryFilter from 'gmp/models/filter/query-filter';
import Result from 'gmp/models/result';
import {createSession} from 'gmp/testing';
import ContainerScanningResultsTab from 'web/pages/reports/details/result/ContainerScanningResultsTab';

const result = Result.fromElement({
  _id: '1',
  name: 'Test Result',
  severity: 7.5,
});

const reloadIntervalActive = 100; // short value for timer tests

const createGmp = ({
  get = testing.fn().mockResolvedValue({
    data: [result],
    meta: {
      counts: new CollectionCounts({filtered: 1, all: 1, first: 1, rows: 10}),
      filter: QueryFilter.fromString(),
    },
  }),
} = {}) => ({
  results: {
    get,
  },
  settings: {
    reloadInterval: 15000,
    reloadIntervalActive,
    reloadIntervalInactive: 60000,
    enableEPSS: false,
  },
  session: createSession({token: 'test-token'}),
});

describe('ContainerScanningResultsTab', () => {
  test('should render loading state initially', () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString();

    const gmp = createGmp();

    const {render} = rendererWith({capabilities: true, gmp});

    render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Running'}
      />,
    );

    expect(screen.getByTestId('loading')).toBeInTheDocument();
  });

  test('should fetch results with report ID filter', async () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString('severity>5');
    const gmp = createGmp();

    const {render} = rendererWith({capabilities: true, gmp});

    render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Running'}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    });

    expect(gmp.results.get).toHaveBeenCalled();
    const callArg = gmp.results.get.mock.calls[0][0];
    expect(callArg.filter.toFilterString()).toContain(
      '_and_report_id=report-123',
    );
  });

  test('should handle sorting', async () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString();
    const mockResults = [
      Result.fromElement({
        _id: '1',
        name: 'Result A',
        severity: 5.0,
      }),
      Result.fromElement({
        _id: '2',
        name: 'Result B',
        severity: 8.0,
      }),
    ];

    const getMock = testing.fn().mockResolvedValue({
      data: mockResults,
      meta: {
        counts: new CollectionCounts({
          filtered: 2,
          all: 2,
          first: 1,
          rows: 10,
        }),
        filter,
      },
    });

    const gmp = createGmp({get: getMock});

    const {render} = rendererWith({capabilities: true, gmp});

    const {userEvent} = render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Stopped'}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    });

    const severityHeader = screen.getByRole('button', {name: /severity/i});

    await userEvent.click(severityHeader);

    await waitFor(() => {
      expect(gmp.results.get).toHaveBeenCalledTimes(2);
    });

    const secondCall = gmp.results.get.mock.calls[1][0];
    expect(secondCall.filter.toFilterString()).toContain('sort=severity');
  });

  test('should handle pagination - next page', async () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString('first=1 rows=10');
    const mockResults = [
      Result.fromElement({
        _id: '1',
        name: 'Result 1',
      }),
    ];

    const getMock = testing.fn().mockResolvedValue({
      data: mockResults,
      meta: {
        counts: new CollectionCounts({
          filtered: 20,
          all: 20,
          first: 1,
          rows: 10,
        }),
        filter,
      },
    });

    const gmp = createGmp({get: getMock});

    const {render} = rendererWith({capabilities: true, gmp});

    const {userEvent} = render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Stopped'}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    });

    const nextButtons = screen.getAllByTitle(/next/i);
    const nextButton = nextButtons[0];

    await userEvent.click(nextButton);

    await waitFor(() => {
      expect(gmp.results.get).toHaveBeenCalledTimes(2);
    });

    const secondCall = gmp.results.get.mock.calls[1][0];
    expect(secondCall.filter.toFilterString()).toContain('first=11');
  });

  test('should handle pagination - previous page', async () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString('first=11');
    const mockResults = [
      Result.fromElement({
        _id: '1',
        name: 'Result 1',
      }),
    ];

    const getMock = testing.fn().mockResolvedValue({
      data: mockResults,
      meta: {
        counts: new CollectionCounts({
          filtered: 20,
          all: 20,
          first: 11,
          rows: 10,
        }),
        filter,
      },
    });

    const gmp = createGmp({get: getMock});

    const {render} = rendererWith({capabilities: true, gmp});

    const {userEvent} = render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Stopped'}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    });

    const previousButtons = screen.getAllByTitle(/previous/i);
    const previousButton = previousButtons[0];

    await userEvent.click(previousButton);

    await waitFor(() => {
      expect(gmp.results.get).toHaveBeenCalledTimes(2);
    });

    const secondCall = gmp.results.get.mock.calls[1][0];
    expect(secondCall.filter.toFilterString()).toContain('first=1');
  });

  test('should handle pagination - first page', async () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString('first=11');
    const mockResults = [
      Result.fromElement({
        _id: '1',
        name: 'Result 1',
      }),
    ];

    const getMock = testing.fn().mockResolvedValue({
      data: mockResults,
      meta: {
        counts: new CollectionCounts({
          filtered: 20,
          all: 20,
          first: 11,
          rows: 10,
        }),
        filter,
      },
    });

    const gmp = createGmp({get: getMock});

    const {render} = rendererWith({capabilities: true, gmp});

    const {userEvent} = render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Stopped'}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    });

    const firstButtons = screen.getAllByTitle(/first/i);
    const firstButton = firstButtons[0];

    await userEvent.click(firstButton);

    await waitFor(() => {
      expect(gmp.results.get).toHaveBeenCalledTimes(2);
    });

    const secondCall = gmp.results.get.mock.calls[1][0];
    expect(secondCall.filter.toFilterString()).toContain('first=1');
  });

  test('should handle pagination - last page', async () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString();
    const mockResults = [
      Result.fromElement({
        _id: '1',
        name: 'Result 1',
      }),
    ];

    const getMock = testing.fn().mockResolvedValue({
      data: mockResults,
      meta: {
        counts: new CollectionCounts({
          filtered: 25,
          all: 25,
          first: 1,
          rows: 10,
        }),
        filter,
      },
    });

    const gmp = createGmp({get: getMock});

    const {render} = rendererWith({capabilities: true, gmp});

    const {userEvent} = render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Stopped'}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    });

    const lastButtons = screen.getAllByTitle(/last/i);
    const lastButton = lastButtons[0];

    await userEvent.click(lastButton);

    await waitFor(() => {
      expect(gmp.results.get).toHaveBeenCalledTimes(2);
    });

    const secondCall = gmp.results.get.mock.calls[1][0];
    expect(secondCall.filter.toFilterString()).toContain('first=21');
  });

  test('should update filter when reportFilter prop changes', async () => {
    const reportId = 'report-123';
    const filter1 = QueryFilter.fromString('severity>5');
    const filter2 = QueryFilter.fromString('severity>7');
    const mockResults = [
      Result.fromElement({
        _id: '1',
        name: 'Result 1',
      }),
    ];

    const getMock = testing.fn().mockResolvedValue({
      data: mockResults,
      meta: {
        counts: new CollectionCounts({
          filtered: 1,
          all: 1,
          first: 1,
          rows: 10,
        }),
        filter: filter1,
      },
    });

    const gmp = createGmp({get: getMock});

    const {render} = rendererWith({capabilities: true, gmp});

    const {rerender} = render(
      <ContainerScanningResultsTab
        reportFilter={filter1}
        reportId={reportId}
        status={'Stopped'}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    });

    rerender(
      <ContainerScanningResultsTab
        reportFilter={filter2}
        reportId={reportId}
        status={'Stopped'}
      />,
    );

    await waitFor(() => {
      expect(gmp.results.get).toHaveBeenCalledTimes(2);
    });

    const secondCall = gmp.results.get.mock.calls[1][0];
    expect(secondCall.filter.toFilterString()).toContain('severity>7');
  });

  test('should render error panel on error', async () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString();

    const getMock = testing.fn().mockRejectedValue(new Error('API Error'));

    const gmp = createGmp({get: getMock});

    const {render} = rendererWith({capabilities: true, gmp});

    render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Running'}
      />,
    );

    await waitFor(() => {
      expect(gmp.results.get).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(screen.getByTestId('error-message')).toHaveTextContent(
        'Error while loading Container Image Scan Results for Report report-123',
      );
    });
  });

  test('should show subtle loading indicator when refetching (not full spinner)', async () => {
    const reportId = 'report-123';
    const filter = QueryFilter.fromString();
    const mockResults = [
      Result.fromElement({
        _id: '1',
        name: 'Result 1',
      }),
    ];

    let resolveFirstQuery: ((value: unknown) => void) | undefined;
    let resolveSecondQuery: ((value: unknown) => void) | undefined;

    const firstQueryPromise = new Promise(resolve => {
      resolveFirstQuery = resolve;
    });

    const secondQueryPromise = new Promise(resolve => {
      resolveSecondQuery = resolve;
    });

    const getMock = testing
      .fn()
      .mockReturnValueOnce(firstQueryPromise)
      .mockReturnValueOnce(secondQueryPromise);

    const gmp = createGmp({get: getMock});

    const {render} = rendererWith({capabilities: true, gmp});

    const {userEvent} = render(
      <ContainerScanningResultsTab
        reportFilter={filter}
        reportId={reportId}
        status={'Stopped'}
      />,
    );

    if (resolveFirstQuery) {
      resolveFirstQuery({
        data: mockResults,
        meta: {
          counts: new CollectionCounts({
            filtered: 1,
            all: 1,
            first: 1,
            rows: 10,
          }),
          filter,
        },
      });
    }

    await waitFor(() => {
      expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    });

    const severityHeader = screen.getByRole('button', {name: /severity/i});
    await userEvent.click(severityHeader);

    expect(screen.getByTestId('entities-table')).toBeInTheDocument();
    expect(screen.queryByTestId('loading')).not.toBeInTheDocument();

    if (resolveSecondQuery) {
      resolveSecondQuery({
        data: mockResults,
        meta: {
          counts: new CollectionCounts({
            filtered: 1,
            all: 1,
            first: 1,
            rows: 10,
          }),
          filter: QueryFilter.fromString('sort=severity'),
        },
      });
    }

    await waitFor(() => {
      expect(gmp.results.get).toHaveBeenCalledTimes(2);
    });
  });

  describe('Results polling behavior isActive status', () => {
    test.each([
      [
        'should poll results when task status is active',
        'Running' as const,
        reloadIntervalActive + 50,
        2,
      ],
      [
        'should not poll results when task status is not active',
        'Stopped' as const,
        reloadIntervalActive * 10,
        1,
      ],
    ])('%s', async (_, status, timeToAdvance, expectedCallCount) => {
      testing.useFakeTimers();

      const getMock = testing.fn().mockResolvedValue({
        data: [result],
        meta: {
          counts: new CollectionCounts({
            filtered: 1,
            all: 1,
            first: 1,
            rows: 10,
          }),
          filter: QueryFilter.fromString(),
        },
      });

      const gmp = createGmp({get: getMock});
      const {render} = rendererWith({capabilities: true, gmp});

      render(
        <ContainerScanningResultsTab
          reportFilter={QueryFilter.fromString()}
          reportId={'report-123'}
          status={status}
        />,
      );

      await act(async () => {});
      expect(getMock).toHaveBeenCalledTimes(1);

      await act(async () => {
        await testing.advanceTimersByTimeAsync(timeToAdvance);
      });

      expect(getMock).toHaveBeenCalledTimes(expectedCallCount);

      testing.useRealTimers();
    });
  });
});
