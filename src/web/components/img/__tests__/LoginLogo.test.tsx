/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {MantineProvider} from '@mantine/core';
import {describe, test, expect} from '@gsa/testing';
import {rendererWith, screen} from 'web/testing';
import LoginLogo from 'web/components/img/LoginLogo';

describe('LoginLogo tests', () => {
  test.each([
    ['light', undefined, 'OPENVAS', '/img/openvasHorizontal.svg'],
    ['dark', undefined, 'OPENVAS', '/img/openvasHorizontal-dark.svg'],
    ['light', 'test', 'OPENVAS SCAN', '/img/openvasHorizontal-scan.svg'],
    ['dark', 'test', 'OPENVAS SCAN', '/img/openvasHorizontal-scan-dark.svg'],
  ] as const)(
    'uses the %s logo for vendor label %s',
    (colorScheme, vendorLabel, alt, src) => {
      const {render} = rendererWith({
        gmp: {settings: {vendorLabel}},
      });
      render(
        <MantineProvider forceColorScheme={colorScheme}>
          <LoginLogo />
        </MantineProvider>,
      );
      const element = screen.getByTestId('login-logo');

      expect(element).toHaveAttribute('alt', alt);
      expect(element).toHaveAttribute('data-testid', 'login-logo');
      expect(element).toHaveAttribute('src', src);
    },
  );

  test('does not add a background to the dark logo', () => {
    const {render} = rendererWith({gmp: {settings: {}}});
    render(
      <MantineProvider forceColorScheme="dark">
        <LoginLogo />
      </MantineProvider>,
    );
    const element = screen.getByTestId('login-logo');

    expect(element).toHaveComputedStyle('background-color', 'rgba(0, 0, 0, 0)');
    expect(element).toHaveComputedStyle('padding-top', '0px');
  });
});
