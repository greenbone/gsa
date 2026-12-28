/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {expect, test} from '@gsa/testing';
import {rendererWith, screen, within} from 'web/testing';
import CertBundAdv from 'gmp/models/cert-bund';
import {createSession} from 'gmp/testing';
import DetailsPage from 'web/pages/certbund/DetailsPage';
import {entityLoadingActions} from 'web/store/entities/certbund';

test.each([{categories: ['Network', 'Security']}, {categories: []}])(
  'displays the categories of an advisory ($categories)',
  ({categories}) => {
    const advisory = new CertBundAdv({
      id: 'advisory-1',
      title: 'Example advisory',
      categories,
      cves: ['CVE-2026-1234'],
    });
    const {render, store} = rendererWith({
      capabilities: true,
      gmp: {session: createSession(), settings: {}},
      router: true,
      store: true,
    });
    store.dispatch(entityLoadingActions.success(advisory.id, advisory));
    render(<DetailsPage id={advisory.id} />);

    const categoryBlock = within(
      screen.getByRole('heading', {name: 'Categories'}).parentElement,
    );
    expect(
      categoryBlock.queryAllByRole('listitem').map(item => item.textContent),
    ).toEqual(categories);
    expect(screen.getByRole('link', {name: 'CVE-2026-1234'})).toHaveAttribute(
      'href',
      '/cve/CVE-2026-1234',
    );
    if (categories.length === 0) {
      expect(categoryBlock.getByText('None')).toBeVisible();
    }
  },
);
