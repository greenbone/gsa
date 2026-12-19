/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {screen, within, fireEvent, rendererWith} from 'web/testing';
import ExternalLink from 'web/components/link/ExternalLink';

describe('ExternalLink tests', () => {
  test('should render ExternalLink', () => {
    const {render} = rendererWith({capabilities: true, router: true});
    const {element} = render(
      <ExternalLink title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );

    expect(element).toHaveTextContent('Bar');
    expect(element).toHaveAttribute('title', 'Foo');
    expect(element).toHaveAttribute('href', 'http://foo.bar');
  });

  test('should open confirmation dialog', () => {
    const {render} = rendererWith({capabilities: true, router: true});
    const {element} = render(
      <ExternalLink title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );

    expect(screen.queryDialog()).not.toBeInTheDocument();
    fireEvent.click(element);
    const dialog = screen.getDialog();
    expect(dialog).toBeInTheDocument();
  });

  test('should close confirmation dialog on resume click', () => {
    const oldOpen = window.open;

    window.open = testing.fn();

    const {render} = rendererWith({capabilities: true, router: true});
    const {element} = render(
      <ExternalLink title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );

    expect(screen.queryDialog()).not.toBeInTheDocument();
    fireEvent.click(element);
    const dialog = screen.getDialog();
    expect(dialog).toBeInTheDocument();
    const resumeButton = screen.getDialogSaveButton();
    fireEvent.click(resumeButton);

    const closedDialog = screen.queryDialog();
    expect(closedDialog).not.toBeInTheDocument();

    window.open = oldOpen;
  });

  test('should open url in new window', () => {
    const oldOpen = window.open;

    window.open = testing.fn();

    const {render} = rendererWith({capabilities: true, router: true});
    const {element} = render(
      <ExternalLink title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );

    fireEvent.click(element);

    const dialog = within(screen.getDialog());
    fireEvent.click(dialog.getByText('Follow Link'));
    expect(window.open).toHaveBeenCalledWith(
      'http://foo.bar',
      '_blank',
      'noopener, scrollbars=1, resizable=1',
    );

    window.open = oldOpen;
  });

  test('should render with textOnly', () => {
    const {render} = rendererWith({capabilities: true, router: true});
    const {element} = render(
      <ExternalLink textOnly={true} title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );

    expect(element).toHaveTextContent('Bar');
    expect(element).toHaveAttribute('title', 'Foo');
    expect(element).not.toHaveAttribute('href');
  });

  test('should show the vendorTitle in the confirmation dialog', () => {
    const {render} = rendererWith({
      capabilities: true,
      router: true,
      gmp: {settings: {vendorTitle: 'Example Product'}},
    });
    const {element} = render(
      <ExternalLink title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );

    fireEvent.click(element);

    expect(screen.getDialogTitle()).toHaveTextContent(
      'You are leaving Example Product',
    );
    expect(screen.getDialogContent()).toHaveTextContent(
      'This dialog will open a new window for http://foo.bar if you click on "follow link". Following this link is on your own responsibility. Example Product does not endorse the content you will see there.',
    );
  });

  test('should show OPENVAS in the confirmation dialog when vendorTitle is not set', () => {
    const {render} = rendererWith({
      capabilities: true,
      router: true,
      gmp: {settings: {}},
    });
    const {element} = render(
      <ExternalLink title="Foo" to="http://foo.bar">
        Bar
      </ExternalLink>,
    );

    fireEvent.click(element);

    expect(screen.getDialogTitle()).toHaveTextContent(
      'You are leaving OPENVAS',
    );
    expect(screen.getDialogContent()).toHaveTextContent(
      'This dialog will open a new window for http://foo.bar if you click on "follow link". Following this link is on your own responsibility. OPENVAS does not endorse the content you will see there.',
    );
  });
});
