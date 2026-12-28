/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {within, screen, render} from 'web/testing';
import {createIconComponents} from 'web/components/icon/createIconComponents';
import {hexToRgb} from 'web/testing/custom-matchers';
import Theme from 'web/utils/theme';

const MockIcon = props => <svg {...props} data-testid="mock-icon" />;

describe('createIconComponents', () => {
  describe('Lucide icon', () => {
    const lucideIconSet = [
      {
        name: 'DummyLucideIcon',
        component: MockIcon,
        dataTestId: 'dummy-lucide-icon',
        ariaLabel: 'Dummy Lucide Icon',
        isLucide: true,
      },
    ];

    test('should create static icon components with correct props', () => {
      const IconComponents = createIconComponents(lucideIconSet);
      const DummyLucideIcon = IconComponents.DummyLucideIcon;

      render(<DummyLucideIcon active={true} color="red" />);

      const iconElement = screen.getByTestId('dummy-lucide-icon');
      expect(iconElement).toHaveAttribute('aria-label', 'Dummy Lucide Icon');
      expect(iconElement).toHaveAttribute('data-testid', 'dummy-lucide-icon');

      const svgElement = within(iconElement).getByTestId('mock-icon');
      expect(svgElement).toBeVisible();
      expect(svgElement).toHaveAttribute('color', 'red');
    });

    test('uses the scheme-aware foreground when no icon color is supplied', () => {
      const {DummyLucideIcon} = createIconComponents(lucideIconSet);
      render(<DummyLucideIcon />);

      expect(screen.getByTestId('mock-icon')).toHaveAttribute(
        'color',
        Theme.text,
      );
    });

    test('should create action icon components with default props', () => {
      const IconComponents = createIconComponents(lucideIconSet);
      const DummyLucideIcon = IconComponents.DummyLucideIcon;

      render(
        <DummyLucideIcon active={true} color="red" onClick={testing.fn()} />,
      );

      const iconElement = screen.getByTestId('dummy-lucide-icon');
      expect(iconElement).toHaveAttribute('aria-label', 'Dummy Lucide Icon');
      expect(iconElement).toHaveAttribute('data-testid', 'dummy-lucide-icon');
    });

    test('should create action icon components with custom props and disabled', () => {
      const IconComponents = createIconComponents(lucideIconSet);
      const DummyLucideIcon = IconComponents.DummyLucideIcon;

      render(
        <DummyLucideIcon
          active={false}
          color="red"
          data-testid="custom-icon"
          onClick={testing.fn()}
        />,
      );

      const iconElement = screen.getByTestId('custom-icon');
      expect(iconElement).toHaveAttribute('aria-label', 'Dummy Lucide Icon');
      expect(iconElement).toHaveAttribute('data-testid', 'custom-icon');
      expect(iconElement).toHaveAttribute('disabled');
      const svgElement = within(iconElement).getByTestId('mock-icon');
      expect(svgElement).toBeVisible();
      expect(svgElement).not.toHaveAttribute('color');
    });
  });

  describe('Non-Lucide icon', () => {
    const svgIconDefinitions = [
      {
        name: 'DummyLucideIcon',
        component: MockIcon,
        dataTestId: 'dummy-lucide-icon',
        ariaLabel: 'Dummy Lucide Icon',
        isLucide: false,
      },
    ];
    test('should create static icon components with correct props', () => {
      const IconComponents = createIconComponents(svgIconDefinitions);
      const DummyLucideIcon = IconComponents.DummyLucideIcon;

      render(<DummyLucideIcon active={true} color="red" />);

      const iconElement = screen.getByTestId('dummy-lucide-icon');
      expect(iconElement).toHaveAttribute('aria-label', 'Dummy Lucide Icon');
      expect(iconElement).toHaveAttribute('data-testid', 'dummy-lucide-icon');
      const svgElement = within(iconElement).getByText('', {selector: 'svg'});
      expect(svgElement).toHaveStyle({fill: hexToRgb('#FF0000')});
    });

    test('should create action icon components with default props', () => {
      const IconComponents = createIconComponents(svgIconDefinitions);
      const DummyLucideIcon = IconComponents.DummyLucideIcon;

      render(
        <DummyLucideIcon active={true} color="red" onClick={testing.fn()} />,
      );

      const iconElement = screen.getByTestId('dummy-lucide-icon');
      expect(iconElement).toHaveAttribute('aria-label', 'Dummy Lucide Icon');
      expect(iconElement).toHaveAttribute('data-testid', 'dummy-lucide-icon');
      expect(within(iconElement).getByTestId('mock-icon')).toHaveStyle({
        fill: 'currentColor',
      });
    });

    test('should create action icon components with custom props and disabled', () => {
      const IconComponents = createIconComponents(svgIconDefinitions);
      const DummyLucideIcon = IconComponents.DummyLucideIcon;

      render(
        <DummyLucideIcon
          active={false}
          color="red"
          data-testid="custom-icon"
          onClick={testing.fn()}
        />,
      );

      const iconElement = screen.getByTestId('custom-icon');
      expect(iconElement).toHaveAttribute('aria-label', 'Dummy Lucide Icon');
      expect(iconElement).toHaveAttribute('data-testid', 'custom-icon');
      expect(iconElement).toHaveAttribute('disabled');
      expect(iconElement).toHaveStyleWithColor(
        'fill',
        '#000000', // GrayText color in hex format
      );
      expect(within(iconElement).getByTestId('mock-icon')).toHaveStyle({
        fill: 'rgb(153, 153, 153)',
      });
    });
  });
});
