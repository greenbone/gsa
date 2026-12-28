/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {expect, test, testing} from '@gsa/testing';
import {getSelectItemElementsForSelect, rendererWith, wait} from 'web/testing';
import {DEFAULT_SENSOR_ID} from 'gmp/commands/performance';
import Response from 'gmp/http/response';
import Scanner from 'gmp/models/scanner';
import {createSession} from 'gmp/testing';
import PerformancePage from 'web/pages/performance/PerformancePage';

test('should use the default performance reports for a scan cluster scanner URL', async () => {
  const sensor = Scanner.fromElement({
    _id: 'sensor',
    type: '5',
    name: 'Greenbone Sensor',
  });
  const gmp = {
    settings: {enableGreenboneSensor: true},
    session: createSession(),
    scanners: {get: testing.fn().mockResolvedValue(new Response([sensor]))},
    performance: {
      getAll: testing.fn().mockResolvedValue(new Response([])),
    },
  };
  const {render} = rendererWith({
    gmp,
    route: '/performance?scanner=cluster',
  });
  render(<PerformancePage />);
  await wait();

  const filter = gmp.scanners.get.mock.calls[0][0].filter;
  expect(filter.get('type')).toBe('5');
  const options = await getSelectItemElementsForSelect();
  expect(options.map(option => option.textContent)).toEqual([
    '--',
    'Greenbone Sensor',
  ]);
  expect(gmp.performance.getAll).toHaveBeenCalledExactlyOnceWith({
    sensorId: DEFAULT_SENSOR_ID,
  });
});
