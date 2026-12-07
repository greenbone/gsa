/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {rendererWith, screen, wait} from 'web/testing';
import EverythingCapabilities from 'gmp/capabilities/everything';
import Features from 'gmp/capabilities/features';
import Response from 'gmp/http/response';
import {createSession} from 'gmp/testing';
import Page from 'web/pages/Page';

describe('Page tests', () => {
  test('renders null when capabilities are not loaded', () => {
    const gmp = {
      user: {
        currentCapabilities: testing
          .fn()
          .mockResolvedValue(new Response<undefined>(undefined)),
        currentFeatures: testing
          .fn()
          .mockResolvedValue(new Response<Features>(new Features())),
      },
    };

    const {render} = rendererWith({gmp});
    const {container} = render(
      <Page>
        <div>Child Content</div>
      </Page>,
    );

    expect(screen.queryByText('Child Content')).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });

  test('renders the page with all components when capabilities are loaded', async () => {
    const gmp = {
      user: {
        currentCapabilities: testing
          .fn()
          .mockResolvedValue(new Response(new EverythingCapabilities())),
        currentFeatures: testing
          .fn()
          .mockResolvedValue(new Response<Features>(new Features())),
      },
      feedstatus: {
        isEnterpriseFeed: testing.fn().mockResolvedValue(false),
        checkFeedSync: testing.fn().mockResolvedValue({
          isSyncing: true,
        }),
      },
      settings: {
        manualUrl: 'https://example.com/manual',
        enableCommunityFeedNotification: true,
      },
      session: createSession(),
    };
    const {render} = rendererWith({gmp});
    render(
      <Page>
        <div>Child Content</div>
      </Page>,
    );

    await wait();

    // Suricatoos: the shell of the fork (AppShell) in place of the one of the
    // ui-lib: one banner, one navigation and the main; the groups of the
    // navigation are buttons with the names of §6.3, the direct links are links;
    // no footer, no version under the menu
    expect(screen.getAllByRole('banner')).toHaveLength(1);
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
    for (const name of ['Dashboards', 'Reports']) {
      expect(screen.getByRole('link', {name})).toBeInTheDocument();
    }
    for (const name of [
      'Scans',
      'Findings and remediation',
      'Assets',
      'Endpoints',
      'Compliance',
      'Knowledge base',
      'Configuration',
      'System',
      'Administration',
      'Help',
    ]) {
      expect(screen.getByRole('button', {name})).toBeInTheDocument();
    }
    expect(screen.getByRole('main')).toBeInTheDocument();
    // Suricatoos: the notice has two versions (the one with the link to the manual
    // of Greenbone is hidden by the theme); the one shown has the whole sentence
    expect(
      screen.getByText(
        'Please wait while the feed is syncing. Scans are not available during this time.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.queryByText(/Copyright/i)).not.toBeInTheDocument();
    expect(document.querySelector('[data-suricatoos-login]')).toBeNull();
    expect(screen.queryByTestId('header-logo-link')).not.toBeInTheDocument();
    expect(screen.queryByTestId('version')).not.toBeInTheDocument();
    expect(document.querySelector('[data-sur-shell]')).not.toBeNull();
    expect(screen.getByText('Child Content')).toBeInTheDocument();
  });
});
