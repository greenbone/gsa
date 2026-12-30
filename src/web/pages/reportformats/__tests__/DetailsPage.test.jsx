/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {expect, test} from '@gsa/testing';
import {fireEvent, rendererWith, screen, within} from 'web/testing';
import ReportFormat from 'gmp/models/report-format';
import {createSession} from 'gmp/testing';
import DetailsPage from 'web/pages/reportformats/DetailsPage';
import {entityLoadingActions} from 'web/store/entities/reportformats';

test('displays report format multi-select parameters as bullets', () => {
  const reportFormat = ReportFormat.fromElement({
    _id: 'format-1',
    name: 'Example format',
    param: {
      name: 'Options',
      type: 'multi_selection',
      value: '["Option B","Option A"]',
      default: '[]',
    },
  });
  const {render, store} = rendererWith({
    capabilities: true,
    gmp: {session: createSession(), settings: {}},
    router: true,
    store: true,
  });
  store.dispatch(entityLoadingActions.success(reportFormat.id, reportFormat));
  render(<DetailsPage id={reportFormat.id} />);

  fireEvent.click(screen.getTab(/^Parameters/));
  const row = screen.getByRole('row', {name: /^Options/});
  expect(
    within(row)
      .getAllByRole('listitem')
      .map(item => item.textContent),
  ).toEqual(['Option B', 'Option A']);
});
