/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import {screen, rendererWith, within} from 'web/testing';
import Capabilities from 'gmp/capabilities/capabilities';
import ReportConfig from 'gmp/models/report-config';
import {mockReportConfig} from 'web/pages/reportconfigs/__fixtures__/MockReportConfig';
import Details, {ReportConfigParamValue} from 'web/pages/reportconfigs/Details';

describe('Report Config Details tests', () => {
  test.each([{value: undefined}, {value: ['OptionA', 'OptionB']}, {value: []}])(
    'renders multi-select values with override $value',
    ({value}) => {
      const param = {
        type: 'multi_selection',
        value: ['OptionC', 'OptionB'],
      };
      const {render} = rendererWith();
      render(<ReportConfigParamValue param={param} value={value} />);

      expect(
        screen.queryAllByRole('listitem').map(item => item.textContent),
      ).toEqual(value ?? param.value);
    },
  );

  test('should render full Details', () => {
    const config = ReportConfig.fromElement(mockReportConfig);

    const caps = new Capabilities(['everything']);

    const {render} = rendererWith({capabilities: caps, router: true});

    const {element} = render(<Details entity={config} />);

    expect(element).toHaveTextContent('StringParam');
    expect(element).toHaveTextContent('StringValue');

    expect(element).toHaveTextContent('TextParam');
    const preElements = element.querySelectorAll('pre');
    expect(preElements[0]).toHaveTextContent('TextValue');

    expect(element).toHaveTextContent('IntegerParam');
    expect(element).toHaveTextContent('12');
    expect(element).toHaveTextContent('SelectionParam');
    expect(element).toHaveTextContent('OptionB');
    expect(element).toHaveTextContent('ReportFormatListParam');
    expect(element).toHaveTextContent('non-configurable');

    const detailsLinks = screen.getAllByTestId('details-link');

    // Report format of the config
    expect(detailsLinks[0]).toHaveTextContent('example-configurable-1');
    expect(detailsLinks[0]).toHaveAttribute('href', '/report-format/123456');

    // Report format params
    expect(detailsLinks[1]).toHaveTextContent('non-configurable-1');
    expect(detailsLinks[1]).toHaveAttribute('href', '/report-format/654321');
    expect(detailsLinks[2]).toHaveTextContent('non-configurable-2');
    expect(detailsLinks[2]).toHaveAttribute('href', '/report-format/7654321');

    const alerts = within(
      screen.getByRole('list', {name: 'Alerts using this Report Config'}),
    );
    expect(alerts.getAllByRole('listitem')).toHaveLength(2);
    expect(alerts.getByRole('link', {name: 'ABC'})).toHaveAttribute(
      'href',
      '/alert/321',
    );
    expect(alerts.getByRole('link', {name: 'XYZ'})).toHaveAttribute(
      'href',
      '/alert/789',
    );
  });

  test('should render orphaned config details', () => {
    const config = ReportConfig.fromElement({
      _id: '123',
      name: 'foo',
      comment: 'bar',
      orphan: 1,
      report_format: {
        id: '123456',
        name: 'foo',
      },
    });

    const caps = new Capabilities(['everything']);

    const {render} = rendererWith({capabilities: caps, router: true});

    const {element} = render(<Details entity={config} />);

    expect(element).toHaveTextContent(
      'not available for orphaned report configs',
    );
  });
});
