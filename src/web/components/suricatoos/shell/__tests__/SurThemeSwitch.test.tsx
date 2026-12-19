/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test} from '@gsa/testing';
import {fireEvent, rendererWith, screen} from 'web/testing';
import SurThemeSwitch from 'web/components/suricatoos/shell/SurThemeSwitch';

describe('SurThemeSwitch', () => {
  test('a click switches the color scheme, and the button keeps its name', () => {
    const {render} = rendererWith();
    render(<SurThemeSwitch />);
    const button = screen.getByRole('button', {name: 'Switch color theme'});
    expect(button.querySelector('svg')).toHaveClass('lucide-moon');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(button);
    expect(
      screen
        .getByRole('button', {name: 'Switch color theme'})
        .querySelector('svg'),
    ).toHaveClass('lucide-sun');
  });
});
