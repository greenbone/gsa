/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  testing,
} from '@gsa/testing';
import {render, screen} from 'web/testing';
import Filter from 'gmp/models/filter';
import {parseFilterTermsFromString} from 'gmp/models/filter/filter-term';
import {
  type DisplayState,
  type DisplayProps,
} from 'web/components/dashboard/display';
import DataDisplay, {
  type DataDisplayProps,
} from 'web/components/dashboard/display/DataDisplay';
import Theme from 'web/utils/theme';

interface TestData {
  value: string;
}

interface TestState extends DisplayState {
  showLegend?: boolean;
}

type TestProps = DataDisplayProps<TestData[], TestState> &
  Pick<DisplayProps, 'isLoading' | 'onRemoveClick'>;

const createProps = (overrides: Partial<TestProps> = {}): TestProps => ({
  children: testing.fn(({data}) => (
    <div data-testid="chart">{data?.[0]?.value ?? 'empty'}</div>
  )),
  data: [{value: 'raw'}],
  dataRow: rows => rows?.map(row => [row.value]) ?? [],
  dataTitles: ['Value'],
  height: 100,
  icons: () => <div data-testid="icons" />,
  initialState: {showLegend: false},
  onSelectFilterClick: () => {},
  setState: () => ({showLegend: false}),
  showFilterSelection: true,
  showFilterString: false,
  showSvgDownload: true,
  showToggleLegend: true,
  state: {showLegend: false},
  title: ({data}) => `chart-1: ${data?.[0]?.value ?? 'empty'}`,
  width: 200,
  ...overrides,
});

describe('DataDisplay component tests', () => {
  beforeEach(() => {
    testing.spyOn(window.URL, 'createObjectURL').mockReturnValue('blob:test');
    testing.spyOn(window.URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    testing.restoreAllMocks();
  });

  test('should render the data and chart with its title', () => {
    const props = createProps();

    render(<DataDisplay<TestData[], TestProps, TestState> {...props} />);

    expect(screen.getByText('chart-1: raw')).toBeInTheDocument();
    expect(screen.getByTestId('chart')).toHaveTextContent('raw');
    expect(screen.getByTestId('icons')).toBeInTheDocument();
  });

  test('should render a string title', () => {
    render(
      <DataDisplay<TestData[], TestProps, TestState>
        {...createProps({title: 'Static title'})}
      />,
    );

    expect(screen.getByText('Static title')).toBeInTheDocument();
  });

  test('should not render chart children while loading', () => {
    const children = testing.fn(() => <div data-testid="chart" />);
    const props = createProps({
      children,
      data: undefined,
      isLoading: true,
    });

    render(<DataDisplay<TestData[], TestProps, TestState> {...props} />);

    expect(children).not.toHaveBeenCalled();
    expect(screen.getByTestId('loading')).toBeVisible();
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
  });

  test('should not render chart children while loading when data is available', () => {
    const children = testing.fn(() => <div data-testid="chart" />);
    const props = createProps({children, isLoading: true});

    render(<DataDisplay<TestData[], TestProps, TestState> {...props} />);

    expect(children).not.toHaveBeenCalled();
    expect(screen.getByTestId('loading')).toBeVisible();
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
  });

  test('should update the chart when loading state changes', () => {
    const children = testing.fn(() => <div data-testid="chart" />);
    const props = createProps({
      children,
      data: undefined,
    });
    const {rerender} = render(
      <DataDisplay<TestData[], TestProps, TestState> {...props} />,
    );

    expect(screen.getByTestId('chart')).toBeInTheDocument();

    rerender(
      <DataDisplay<TestData[], TestProps, TestState>
        {...props}
        isLoading={true}
      />,
    );

    expect(screen.getByTestId('loading')).toBeVisible();
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
  });

  test('should forward display settings and handlers to the icon renderer', () => {
    const icons = testing.fn(() => <div data-testid="icons" />);
    const props = createProps({
      icons,
      showFilterSelection: false,
      showSvgDownload: false,
      showToggleLegend: false,
    });

    render(<DataDisplay<TestData[], TestProps, TestState> {...props} />);

    expect(icons).toHaveBeenCalledTimes(1);
    expect(icons).toHaveBeenCalledWith(
      expect.objectContaining({
        showCsvDownload: true,
        showFilterSelection: false,
        showSvgDownload: false,
        showToggleLegend: false,
        onDownloadCsvClick: expect.any(Function),
        onDownloadSvgClick: expect.any(Function),
        onSelectFilterClick: props.onSelectFilterClick,
        setState: expect.any(Function),
        state: props.state,
      }),
    );
  });

  test('should rerender when the filter changes', () => {
    const firstFilter = new Filter({
      id: 'filter-1',
      name: 'First filter',
      terms: parseFilterTermsFromString('foo=one'),
    });
    const secondFilter = new Filter({
      id: 'filter-2',
      name: 'Second filter',
      terms: parseFilterTermsFromString('foo=two'),
    });
    const props = createProps({
      filter: firstFilter,
      showFilterString: true,
    });
    const {rerender} = render(
      <DataDisplay<TestData[], TestProps, TestState> {...props} />,
    );

    expect(screen.getByText('First filter')).toBeInTheDocument();
    expect(screen.getByText('foo=one')).toBeInTheDocument();

    rerender(
      <DataDisplay<TestData[], TestProps, TestState>
        {...props}
        filter={secondFilter}
        showFilterString={true}
      />,
    );

    expect(screen.getByText('Second filter')).toBeInTheDocument();
    expect(screen.getByText('foo=two')).toBeInTheDocument();
  });

  test('should rerender when the data is changed', () => {
    const firstFilter = new Filter({
      id: 'filter-1',
      name: 'First filter',
      terms: parseFilterTermsFromString('foo=one'),
    });
    const children = testing.fn(({data}) => (
      <div data-testid="chart">{data?.[0]?.value ?? 'empty'}</div>
    ));
    const props = createProps({children, filter: firstFilter});
    const {rerender} = render(
      <DataDisplay<TestData[], TestProps, TestState> {...props} />,
    );

    expect(children).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('chart')).toHaveTextContent('raw');

    rerender(
      <DataDisplay<TestData[], TestProps, TestState>
        {...props}
        data={[{value: 'changed'}]}
      />,
    );

    expect(children).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('chart')).toHaveTextContent('changed');
  });

  test('should create a CSV download with escaped data', async () => {
    const icons = testing.fn(({onDownloadCsvClick}) => (
      <button data-testid="download-csv" onClick={onDownloadCsvClick} />
    ));
    const props = createProps({
      data: [{value: 'raw, "value"'}],
      dataRow: rows => rows?.map(row => [row.value, 'second']) ?? [],
      dataTitles: ['Value', 'Other'],
      icons,
    });

    render(<DataDisplay<TestData[], TestProps, TestState> {...props} />);

    screen.getByTestId('download-csv').click();

    // oxlint-disable-next-line typescript/unbound-method
    const createObjectURL = window.URL.createObjectURL as ReturnType<
      typeof testing.fn
    >;
    expect(createObjectURL).toHaveBeenCalled();
    const csvBlob = createObjectURL.mock.calls.at(-1)?.[0] as Blob;
    expect(await csvBlob.text()).toBe(
      '"chart-1: raw, ""value"""\n"Value","Other"\n"raw, ""value""","second"',
    );
    const download = document.querySelector('a');
    expect(download).toHaveAttribute('download', 'data.csv');
    expect(download).toHaveAttribute('href', 'blob:test');
  });

  test('should export concrete light chart colors while dark mode is active', async () => {
    const icons = testing.fn(({onDownloadSvgClick}) => (
      <button data-testid="download-svg" onClick={onDownloadSvgClick} />
    ));
    const props = createProps({
      children: ({svgRef}) => (
        <svg ref={svgRef} data-testid="live-chart">
          <circle fill={Theme.chartCritical} stroke={Theme.chartTrend} />
          <path fill="url(#chart-gradient)" stroke="none" />
          <defs>
            <linearGradient id="chart-gradient">
              <stop stopColor={Theme.accent} />
            </linearGradient>
          </defs>
        </svg>
      ),
      icons,
    });

    render(<DataDisplay<TestData[], TestProps, TestState> {...props} />);

    const root = document.documentElement;
    const previousScheme = root.getAttribute('data-mantine-color-scheme');
    root.setAttribute('data-mantine-color-scheme', 'dark');
    try {
      screen.getByTestId('download-svg').click();
    } finally {
      if (previousScheme === null) {
        root.removeAttribute('data-mantine-color-scheme');
      } else {
        root.setAttribute('data-mantine-color-scheme', previousScheme);
      }
    }

    // oxlint-disable-next-line typescript/unbound-method
    const createObjectURL = window.URL.createObjectURL as ReturnType<
      typeof testing.fn
    >;
    expect(createObjectURL).toHaveBeenCalled();
    const svgBlob = createObjectURL.mock.calls.at(-1)?.[0] as Blob;
    expect(svgBlob.type).toBe('image/svg+xml');
    const contents = await svgBlob.text();
    const exported = new DOMParser().parseFromString(contents, 'image/svg+xml');
    expect(exported.querySelector('circle')?.getAttribute('fill')).toBe(
      Theme.severityClassCritical,
    );
    expect(exported.querySelector('circle')?.getAttribute('stroke')).toBe(
      Theme.darkGreenTransparent,
    );
    expect(exported.querySelector('path')?.getAttribute('fill')).toBe(
      'url(#chart-gradient)',
    );
    expect(exported.querySelector('stop')?.getAttribute('stop-color')).toBe(
      Theme.darkGreen,
    );
    expect(contents).not.toContain('var(--gsa-');
    expect(
      screen.getByTestId('live-chart').querySelector('circle'),
    ).toHaveAttribute('stroke', Theme.chartTrend);
    const download = document.querySelector('a');
    expect(download).toHaveAttribute('download', 'chart.svg');
    expect(download).toHaveAttribute('href', 'blob:test');
  });
});
