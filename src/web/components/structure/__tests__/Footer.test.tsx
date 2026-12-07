/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import {rendererWith, screen} from 'web/testing';
import Footer from 'web/components/structure/Footer';

describe('Footer tests', () => {
  test('should render footer with copyright', () => {
    const {render} = rendererWith({store: true});

    // Suricatoos: the Footer.tsx of the tag writes "2009-2026"; the year of the
    // clock would fail from 2027 on (the patch fixes the time zone of the tests
    // the same way: in the test, not in the runner)
    const currentYear = 2026;
    render(<Footer />);

    const copyrightText = `Copyright © 2009-${currentYear} by Greenbone AG,`;
    expect(screen.getByText(copyrightText)).toBeInTheDocument();

    expect(
      screen.getByRole('link', {name: 'www.greenbone.net'}),
    ).toHaveAttribute('href', 'https://www.greenbone.net/en');
  });

  test.each([
    ['de', 'https://www.greenbone.net'],
    ['en', 'https://www.greenbone.net/en'],
  ])('should render footer with %s link', (locale, expectedHref) => {
    const {render} = rendererWith({
      store: true,
      language: {
        language: locale,
      },
    });

    render(<Footer />);

    expect(screen.getByRole('link')).toHaveAttribute('href', expectedHref);
  });
});
