/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import {render, screen} from 'web/testing';
import FootNote from 'web/components/footnote/Footnote';

describe('Footnote tests', () => {
  test('uses a readable muted color in light mode', () => {
    render(<FootNote data-testid="footnote" />);

    expect(screen.getByTestId('footnote')).toHaveColor('#666666');
  });

  test('should render children', () => {
    render(<FootNote>Hello World</FootNote>);

    expect(screen.getByText('Hello World')).toBeInTheDocument();
  });
});
