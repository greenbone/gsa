/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  describe,
  test,
  expect,
  testing,
  beforeEach,
  afterEach,
  onTestFinished,
} from '@gsa/testing';
import {fireEvent, render, screen, waitFor} from 'web/testing';
import Icon from 'web/components/icon/Icon';
import {
  ICON_SIZE_LARGE_PIXELS,
  ICON_SIZE_SMALL_PIXELS,
} from 'web/hooks/useIconSize';

const captureConsoleErrors = () => {
  const logError = testing.fn<Console['error']>();
  testing.stubGlobal('console', {...console, error: logError});
  onTestFinished(() => {
    testing.unstubAllGlobals();
  });
  return logError;
};

describe('Icon', () => {
  beforeEach(() => {
    globalThis.fetch = testing.fn(
      async () => ({text: async () => ''}) as Response,
    );
  });

  afterEach(() => {
    testing.restoreAllMocks();
  });

  test('renders with the specified large size', () => {
    const {element} = render(<Icon img="test.svg" size="large" />);

    expect(element).toHaveStyle({
      width: ICON_SIZE_LARGE_PIXELS,
      height: ICON_SIZE_LARGE_PIXELS,
    });
  });

  test('renders with the default small size when no size is given', () => {
    const {element} = render(<Icon img="test.svg" />);

    expect(element).toHaveStyle({
      width: ICON_SIZE_SMALL_PIXELS,
      height: ICON_SIZE_SMALL_PIXELS,
    });
  });

  test('calls onClick with value when clicked', () => {
    const handleClick = testing.fn();
    const {element} = render(
      <Icon img="test.svg" value="task-42" onClick={handleClick} />,
    );

    fireEvent.click(element);

    expect(handleClick).toHaveBeenCalledWith('task-42');
  });

  test('does not call onClick when it is not provided', () => {
    const handleClick = testing.fn();
    const {element} = render(<Icon img="test.svg" />);

    fireEvent.click(element);

    expect(handleClick).not.toHaveBeenCalled();
  });

  test('renders an anchor when the to prop is provided', () => {
    render(<Icon img="test.svg" to="/tasks" />);

    expect(screen.getByRole('link')).toHaveAttribute('href', '/tasks');
  });

  test('does not render an anchor when the to prop is omitted', () => {
    render(<Icon img="test.svg" />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  test('logs only the operation when the icon fetch fails', async () => {
    const logError = captureConsoleErrors();
    testing
      .mocked(globalThis.fetch)
      .mockRejectedValue(new Error('test-private-fetch-error'));

    const {element} = render(<Icon img="test.svg" />);

    await waitFor(() => {
      expect(logError.mock.calls).toStrictEqual([
        ['%cweb.components.icon', expect.any(String), 'Failed to load icon'],
      ]);
    });
    expect(element.querySelector('svg')).toBeNull();
  });

  test('logs only the operation when the icon is already detached at cleanup', async () => {
    const logError = captureConsoleErrors();
    testing
      .mocked(globalThis.fetch)
      .mockResolvedValue(
        new Response('<svg xmlns="http://www.w3.org/2000/svg" />'),
      );
    const {element, unmount} = render(<Icon img="test.svg" />);
    const svg = await waitFor(() => {
      const currentSvg = element.querySelector('svg');
      expect(currentSvg).toBeInTheDocument();
      return currentSvg;
    });

    svg?.remove();
    unmount();

    expect(logError.mock.calls).toStrictEqual([
      ['%cweb.components.icon', expect.any(String), 'Failed to remove icon'],
    ]);
  });

  test('preserves the paint declared by a fetched SVG', async () => {
    testing.mocked(globalThis.fetch).mockResolvedValue(
      new Response(`<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor">
        <path stroke="currentColor" />
        <path fill="#000000" />
        <path fill="none" />
      </svg>`),
    );
    const {element} = render(<Icon img="test.svg" />);
    await waitFor(() => {
      expect(element.querySelector('svg')).toHaveAttribute(
        'fill',
        'currentColor',
      );
    });
    const [themeable, fixed, unfilled] = element.querySelectorAll('path');
    expect(themeable).toHaveAttribute('stroke', 'currentColor');
    expect(fixed).toHaveAttribute('fill', '#000000');
    expect(unfilled).toHaveAttribute('fill', 'none');
  });
});
