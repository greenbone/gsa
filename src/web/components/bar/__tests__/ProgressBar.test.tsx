/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import {screen, render} from 'web/testing';
import ProgressBar from 'web/components/bar/ProgressBar';
import Theme from 'web/utils/theme';

describe('ProgressBar tests', () => {
  test.each([
    ['warn', Theme.progressTextWarn],
    ['error', Theme.progressTextError],
    ['low', Theme.progressTextLow],
    ['new', Theme.progressTextNew],
    ['run', Theme.progressTextRun],
    ['log', Theme.progressTextLog],
    ['custom', Theme.white],
  ])('should render clipped text for %s', (background, color) => {
    render(
      <ProgressBar background={background} progress="40">
        Label
      </ProgressBar>,
    );
    const labels = screen.getAllByText('Label');
    const track = screen.getByText('Label', {selector: '[aria-hidden="true"]'});
    const fill = screen.getByText('Label', {
      selector: ':not([aria-hidden="true"])',
    });
    expect(labels).toHaveLength(2);
    expect(track).toHaveColor(Theme.progressTextTrack);
    track.style.setProperty('--gsa-progressTextTrack', 'blue');
    expect(track).toHaveColor('blue');
    expect(track).not.toHaveAttribute('data-testid');
    expect(fill).toHaveColor(color);
    expect(fill).toHaveComputedStyle('clip-path', 'inset(0px 60% 0px 0px)');
    fill.style.setProperty(color.slice(4, color.indexOf(',')), 'red');
    expect(fill).toHaveColor('red');
  });

  test('should allow overriding the filled text color', () => {
    render(
      <ProgressBar background="warn" progress="50" textColor="red">
        Label
      </ProgressBar>,
    );
    const fill = screen.getByText('Label', {
      selector: ':not([aria-hidden="true"])',
    });
    expect(fill).toHaveColor('red');
  });

  test('should expose child test ids only on the fill layer', () => {
    render(
      <ProgressBar progress="50">
        <span data-testid="label">Label</span>
      </ProgressBar>,
    );
    expect(screen.getByTestId('label').parentElement).not.toHaveAttribute(
      'aria-hidden',
    );
  });

  test('should render', () => {
    const {element} = render(
      <ProgressBar background="low" progress="10" title="Progress" />,
    );
    expect(element).toBeVisible();
  });

  test('should render title', () => {
    const {element} = render(
      <ProgressBar background="low" progress="10" title="Progress" />,
    );
    expect(element).toHaveAttribute('title', 'Progress');
  });

  test('should render progress', () => {
    render(<ProgressBar background="low" progress="90" title="Progress" />);
    const progress = screen.getByTestId('progress');
    expect(progress).toHaveComputedStyle('width', '90%');
  });

  test('should not render progress > 100', () => {
    render(<ProgressBar background="low" progress="101" title="Progress" />);
    const progress = screen.getByTestId('progress');
    expect(progress).toHaveComputedStyle('width', '100%');
  });

  test('should not render progress < 0', () => {
    render(<ProgressBar background="low" progress="-1" title="Progress" />);
    const progress = screen.getByTestId('progress');
    expect(progress).toHaveComputedStyle('width', '0%');
  });

  test('should render background = warn', () => {
    render(<ProgressBar background="warn" progress="10" title="Progress" />);
    const progress = screen.getByTestId('progress');
    const actualValue =
      getComputedStyle(progress).getPropertyValue('background');
    expect(actualValue).toContain('linear-gradient');
    expect(actualValue).toBackgroundGradientContainColor(
      Theme.severityWarnYellow,
    );
  });

  test('should render background = error', () => {
    render(<ProgressBar background="error" progress="10" title="Progress" />);
    const progress = screen.getByTestId('progress');
    const actualValue =
      getComputedStyle(progress).getPropertyValue('background');
    expect(actualValue).toContain('linear-gradient');
    expect(actualValue).toBackgroundGradientContainColor(Theme.errorRed);
  });

  test('should render background = low', () => {
    render(<ProgressBar background="low" progress="10" title="Progress" />);
    const progress = screen.getByTestId('progress');
    const actualValue =
      getComputedStyle(progress).getPropertyValue('background');
    expect(actualValue).toContain('linear-gradient');
    expect(actualValue).toBackgroundGradientContainColor(Theme.severityLowBlue);
  });

  test('should render background = new', () => {
    render(<ProgressBar background="new" progress="10" title="Progress" />);
    const progress = screen.getByTestId('progress');
    const actualValue =
      getComputedStyle(progress).getPropertyValue('background');
    expect(actualValue).toContain('linear-gradient');
    expect(actualValue).toBackgroundGradientContainColor(Theme.statusNewGreen);
  });

  test('should render background = run', () => {
    render(<ProgressBar background="run" progress="10" title="Progress" />);
    const progress = screen.getByTestId('progress');
    const actualValue =
      getComputedStyle(progress).getPropertyValue('background');
    expect(actualValue).toContain('linear-gradient');
    expect(actualValue).toBackgroundGradientContainColor(Theme.statusRunGreen);
  });

  test('should render background = log', () => {
    render(<ProgressBar background="log" progress="10" title="Progress" />);
    const progress = screen.getByTestId('progress');
    const actualValue =
      getComputedStyle(progress).getPropertyValue('background');
    expect(actualValue).toContain('linear-gradient');
    expect(actualValue).toBackgroundGradientContainColor(Theme.statusLogGray);
  });

  test('should render box background', () => {
    render(
      <ProgressBar
        background="run"
        boxBackground={Theme.errorRed}
        progress="10"
        title="Progress"
      />,
    );
    const progressbarBox = screen.getByTestId('progressbar-box');
    expect(progressbarBox).toHaveBackgroundColor(Theme.errorRed);
  });

  test('should render gray box background by default', () => {
    render(<ProgressBar background="run" progress="10" title="Progress" />);
    const progressbarBox = screen.getByTestId('progressbar-box');
    expect(progressbarBox).toHaveBackgroundColor(Theme.progressTrack);
  });
});
