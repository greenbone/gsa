/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test} from '@gsa/testing';
import {render, screen, within} from 'web/testing';
import {
  emptyDirectoryGraph,
  replaceDirectorySnapshot,
} from 'gmp/models/directory-graph';
import {summarizeDirectory} from 'web/pages/active-directory/directory-summary';
import DiscoverySummary from 'web/pages/active-directory/DiscoverySummary';

const counts = {
  found: 6,
  unresolvable: 1,
  disabled: 1,
  captured: 1,
  available: 4,
};

describe('DiscoverySummary', () => {
  test('clears partial status when a refreshed parent drops the partial branch', () => {
    let graph = replaceDirectorySnapshot(
      emptyDirectoryGraph(),
      'directory-root',
      'root',
      [{id: 'parent', kind: 'ou', name: 'Parent', parentDn: ''}],
      true,
    );
    graph = replaceDirectorySnapshot(
      graph,
      'parent',
      'first',
      [{id: 'child', kind: 'ou', name: 'Child', parentDn: 'parent'}],
      true,
    );
    graph = replaceDirectorySnapshot(graph, 'child', 'child', [], false);
    expect(summarizeDirectory(graph).isPartial).toBe(true);

    graph = replaceDirectorySnapshot(graph, 'parent', 'refresh', [], true);
    expect(summarizeDirectory(graph).isPartial).toBe(false);
  });
  test('labels loaded computers and preserves overlapping indicators', () => {
    render(<DiscoverySummary counts={counts} showDisabled={false} />);
    const summary = screen.getByRole('group', {name: 'Discovery summary'});
    const loaded = within(summary).getByText('Loaded computers');
    expect(loaded).toBeVisible();
    expect(within(summary).getByText('Unresolvable')).toBeVisible();
    expect(
      within(summary)
        .getAllByRole('definition')
        .map(value => value.textContent),
    ).toEqual(['6', '1', '1', '1', '4']);
    expect(loaded).toHaveAttribute(
      'title',
      expect.stringContaining(
        'Results may be partial and indicators can overlap.',
      ),
    );
    expect(within(summary).getByTestId('database-icon')).toBeInTheDocument();
    expect(within(summary).queryByTestId('copy-icon')).not.toBeInTheDocument();
  });

  test('puts the discovery counts explanation in the partial badge title', () => {
    render(<DiscoverySummary isPartial counts={counts} showDisabled={false} />);
    expect(screen.queryByTestId('info-i')).not.toBeInTheDocument();
    expect(
      screen.getByTitle(/Results may be partial and indicators can overlap/),
    ).toContainElement(screen.getByText('Partial', {exact: true}));
  });

  test('announces updated counts without changing the discovery total', () => {
    const {rerender} = render(
      <DiscoverySummary counts={counts} showDisabled={false} />,
    );
    rerender(<DiscoverySummary showDisabled counts={counts} />);
    const summary = screen.getByRole('group', {name: 'Discovery summary'});
    expect(summary).toHaveAttribute('aria-live', 'polite');
    expect(
      within(summary)
        .getAllByRole('definition')
        .map(value => value.textContent),
    ).toEqual(['6', '1', '0', '1', '4']);
  });
  test('keeps all five cards and marks missing information unavailable', () => {
    render(
      <DiscoverySummary
        counts={{found: 0, disabled: 0}}
        showDisabled={false}
      />,
    );
    expect(
      screen.getAllByRole('definition').map(value => value.textContent),
    ).toEqual(['0', 'Unavailable', '0', 'Unavailable', 'Unavailable']);
  });

  test('shows selectable computers in Available without repeating the match count', () => {
    render(
      <DiscoverySummary
        counts={counts}
        showDisabled={false}
        unmatched={{count: 4, selectableCount: 3, partial: false}}
      />,
    );
    const definitions = screen.getAllByRole('definition');
    expect(definitions).toHaveLength(5);
    expect(definitions[4]).toHaveTextContent(/^43 matches can be selected$/);
    expect(
      screen.queryByText(/Matches in the current view/),
    ).not.toBeInTheDocument();
  });

  test('uses a single number when all visible matches can be selected', () => {
    render(
      <DiscoverySummary
        counts={counts}
        showDisabled={false}
        unmatched={{count: 4, selectableCount: 4, partial: false}}
      />,
    );
    const available = screen.getAllByRole('definition')[4];
    expect(available).toHaveTextContent(/^4All matches can be selected$/);
  });

  test('omits selection wording when the current view has no matches', () => {
    render(
      <DiscoverySummary
        counts={counts}
        showDisabled={false}
        unmatched={{count: 0, selectableCount: 0, partial: false}}
      />,
    );
    const available = screen.getAllByRole('definition')[4];
    expect(
      within(available).getByText('Matches in the current view: 0'),
    ).toBeVisible();
    expect(
      within(available).queryByText(/can be selected/),
    ).not.toBeInTheDocument();
  });

  test('shows the match count when the current view contains fewer computers than Available', () => {
    render(
      <DiscoverySummary
        counts={counts}
        showDisabled={false}
        unmatched={{count: 2, selectableCount: 1, partial: false}}
      />,
    );
    const available = screen.getAllByRole('definition')[4];
    expect(available).toHaveTextContent(/^4/);
    expect(
      within(available).getByText('Matches in the current view: 2'),
    ).toBeVisible();
    expect(
      within(available).getByText('1 match can be selected'),
    ).toBeVisible();
  });

  test('keeps the available total unknown while showing confirmed partial matches', () => {
    render(
      <DiscoverySummary
        counts={{...counts, available: undefined}}
        showDisabled={false}
        unmatched={{count: 2, selectableCount: 0, partial: true}}
      />,
    );
    const available = screen.getAllByRole('definition')[4];
    expect(available).toHaveAttribute('data-unavailable');
    expect(available).toHaveTextContent(/^Unavailable/);
    expect(
      within(available).getByText('Matches in the current view: 2'),
    ).toBeVisible();
    expect(
      within(available).getByText('No matches can be selected'),
    ).toBeVisible();
    expect(
      screen.getByTitle(/unavailable target matching information/),
    ).toContainElement(screen.getByText('Partial', {exact: true}));
  });
});
