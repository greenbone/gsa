/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Accessibility of the screens the Suricatoos patch creates or alters: every
// control has a name and a label tied to it, what happens is announced, and
// what is clickable works from the keyboard. Queries go by role and name, the
// way assistive technology sees the page.

/// <reference types="node" />

/* eslint-disable @typescript-eslint/naming-convention --
   the keys of the fixtures and of the routes mirror the JSON and the paths of the API */

import {notifications} from '@mantine/notifications';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  testing,
} from '@gsa/testing';
import {
  rendererWith,
  screen,
  type userEvent,
  waitFor,
  within,
} from 'web/testing';
import fs from 'node:fs';
import path from 'node:path';
import {renderToStaticMarkup} from 'react-dom/server';
import {ResponseRejection} from 'gmp/http/rejection';
import {createSession} from 'gmp/testing';
import {DEFAULT_SEVERITY_RATING} from 'gmp/utils/severity';
import DataDisplayIcons from 'web/components/dashboard/display/DataDisplayIcons';
import LoginLogo from 'web/components/img/LoginLogo';
import LanguageSwitch from 'web/components/structure/LanguageSwitch';
import AiProvidersPage from 'web/pages/ai-providers/AiProvidersPage';
import DownloadsPage from 'web/pages/downloads/DownloadsPage';
import EndpointAgentsPage from 'web/pages/endpoint-agents/EndpointAgentsPage';
import FeedUpdateSection from 'web/pages/extras/FeedUpdateSection';
import LoginForm from 'web/pages/login/LoginForm';
import LoginPage from 'web/pages/login/LoginPage';
import {cssRules} from 'web/testing/suricatoos-css';
import LiveRegion from 'web/utils/SuricatoosLive';

type Handler = (url: URL, init?: RequestInit) => Response | Promise<Response>;

type User = ReturnType<typeof userEvent.setup>;

const fetchMock = testing.fn<typeof fetch>();

const json = (status: number, body: unknown) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
  });

// Answers by path; whatever has no route is a 404 that names the path.
const serve = (routes: Record<string, Handler>) => {
  fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(String(input as string), 'http://localhost');
    const handler = routes[url.pathname];
    return handler
      ? handler(url, init)
      : json(404, {error: `no route for ${url.pathname}`});
  });
};

const never = () => new Promise<Response>(() => {});

const calls = (path: string) =>
  fetchMock.mock.calls.filter(
    ([input]) =>
      new URL(String(input as string), 'http://localhost').pathname === path,
  );

const createGmp = (settings: Record<string, unknown> = {}) => ({
  settings: {severityRating: DEFAULT_SEVERITY_RATING, ...settings},
  session: createSession({token: 'tok', timezone: 'UTC', username: 'ana'}),
  doLogout: testing.fn().mockResolvedValue(undefined),
});

// Tab until the element has the focus: proves it can be reached by keyboard.
const tabTo = async (user: User, element: HTMLElement, limit = 60) => {
  for (let i = 0; i < limit && document.activeElement !== element; i++) {
    await user.tab();
  }
  expect(element).toHaveFocus();
};

// What the live regions of a page say now. They are on the page, empty, until
// there is something to say, so asking "is there an alert?" is not enough.
const said = (role: 'status' | 'alert', root: HTMLElement = document.body) =>
  within(root)
    .queryAllByRole(role)
    .map(region => region.textContent ?? '')
    .filter(text => text !== '');

// The live region that says `text` now (for the focus, which goes to a region).
const regionSaying = (role: 'status' | 'alert', text: string) => {
  const region = within(document.body)
    .queryAllByRole(role)
    .find(candidate => candidate.textContent === text);
  if (region === undefined) {
    throw new Error(`no ${role} region says "${text}"`);
  }
  return region;
};

beforeEach(() => {
  fetchMock.mockReset();
  testing.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  testing.unstubAllGlobals();
  // the toasts live in a store of their own, which outlives each render
  notifications.clean();
});

const AGENTS = [
  {
    host: 'srv-web-01',
    task: 'Agent srv-web-01',
    task_id: 't1',
    severity: 9.1,
    threat: 'Critical',
    findings: 4,
    critical: 1,
    high: 2,
    medium: 1,
    low: 0,
    last_report: '2026-10-10T10:00:00Z',
    report_id: 'r1',
    reports: 3,
    last_seen: '2026-10-11T10:00:00Z',
    online: true,
    status: 'online',
  },
  {
    host: 'srv-db-02',
    task: 'Agent srv-db-02',
    task_id: 't2',
    severity: 0,
    threat: 'Log',
    findings: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    last_report: '',
    report_id: '',
    reports: 0,
    last_seen: '',
    online: false,
    status: 'offline',
  },
];

describe('Endpoint Agents', () => {
  test('the actions of a row name the host and keep the visible text in the name', async () => {
    serve({'/agents/data.json': () => json(200, AGENTS)});
    const {render} = rendererWith({gmp: createGmp()});
    render(<EndpointAgentsPage />);

    const scan = await screen.findByRole('button', {
      name: 'Scan now: srv-web-01',
    });
    expect(scan).toHaveTextContent('Scan now');
    const findings = screen.getByRole('link', {
      name: 'View findings: srv-web-01',
    });
    expect(findings).toHaveTextContent('View findings');
    expect(findings).toHaveAttribute('href', '/report/r1');

    // the host without a report has no link, but its action has a name too
    expect(
      screen.getByRole('button', {name: 'Scan now: srv-db-02'}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: /srv-db-02/}),
    ).not.toBeInTheDocument();
  });

  test('Scan now is reached with Tab and works with Enter and Space', async () => {
    serve({
      '/agents/data.json': () => json(200, AGENTS),
      '/agents/scan': () => json(200, {}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<EndpointAgentsPage />);

    const scan = await screen.findByRole('button', {
      name: 'Scan now: srv-web-01',
    });
    await tabTo(userEvent, scan);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(calls('/agents/scan')).toHaveLength(1));
    expect(calls('/agents/scan')[0][0]).toBe(
      '/agents/scan?id=srv-web-01&token=tok',
    );
    expect(calls('/agents/scan')[0][1]?.method).toBe('POST');

    await userEvent.keyboard(' ');
    await waitFor(() => expect(calls('/agents/scan')).toHaveLength(2));
  });

  test('the columns sort from the keyboard', async () => {
    serve({'/agents/data.json': () => json(200, AGENTS)});
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<EndpointAgentsPage />);

    await screen.findByText('srv-web-01');
    const hostsInOrder = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map(row => within(row).getAllByRole('cell')[0].textContent);
    // by severity, the highest first
    expect(hostsInOrder()[0]).toContain('srv-web-01');

    const host = screen.getByTestId('table-header-sort-by-host');
    expect(host.tagName).toBe('BUTTON');
    await tabTo(userEvent, host);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(hostsInOrder()[0]).toContain('srv-db-02'));
  });

  test('says aloud that it is loading, in a region that was already on the page', async () => {
    let release: (answer: Response) => void = () => {};
    serve({
      '/agents/data.json': () =>
        new Promise<Response>(resolve => {
          release = resolve;
        }),
    });
    const {render} = rendererWith({gmp: createGmp()});
    render(<EndpointAgentsPage />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Loading...');

    release(json(200, AGENTS));
    await screen.findByText('srv-web-01');
    // the node stays, empty, instead of going away with the message
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toBeEmptyDOMElement();
  });

  test('says aloud what went wrong', async () => {
    serve({'/agents/data.json': () => json(500, {error: 'boom'})});
    const {render} = rendererWith({gmp: createGmp()});
    render(<EndpointAgentsPage />);
    // (the region of the error of a scan is on the page, empty: what is said
    // is what has text)
    await waitFor(() => expect(said('alert')).toHaveLength(1));
    expect(said('alert')[0]).toContain('Error loading the agents');
  });

  test('an expired session is announced as an alert', async () => {
    serve({'/agents/data.json': () => json(401, {error: 'no session'})});
    const {render} = rendererWith({gmp: createGmp()});
    render(<EndpointAgentsPage />);
    await waitFor(() => expect(said('alert')).toHaveLength(1));
    expect(said('alert')[0]).toContain('Session expired');
  });
});

describe('Activate Agent', () => {
  const ENROLL = {
    tenant: 'acme',
    target: 'windows',
    command: 'iwr https://x.example/install.ps1 | iex',
    server: 's',
    ca_pin: 'p',
    token_id: 'k',
    max_uses: 5,
    expires_at: '2026-10-20T12:00:00Z',
  };

  test('the tenant select has the label tied to it', async () => {
    serve({
      '/agent/provision/tenants': () => json(200, {tenants: ['acme', 'beta']}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    render(<DownloadsPage />);

    const select = screen.getByRole('combobox', {name: 'Tenant:'});
    expect(screen.getByLabelText('Tenant:')).toBe(select);
    await waitFor(() =>
      expect(within(select).getAllByRole('option')).toHaveLength(3),
    );
  });

  test('the whole flow works from the keyboard', async () => {
    serve({
      '/agent/provision/tenants': () => json(200, {tenants: ['acme', 'beta']}),
      '/agent/provision/enroll-command': () => json(200, ENROLL),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<DownloadsPage />);

    const select = screen.getByRole('combobox', {name: 'Tenant:'});
    await waitFor(() =>
      expect(within(select).getAllByRole('option')).toHaveLength(3),
    );
    const docker = screen.getByRole('button', {name: 'Docker'});
    expect(docker).toBeDisabled();

    await tabTo(userEvent, select);
    await userEvent.selectOptions(select, 'acme');
    expect(docker).toBeEnabled();

    await tabTo(userEvent, docker);
    await userEvent.keyboard('{Enter}');
    await screen.findByText(ENROLL.command);
    expect(calls('/agent/provision/enroll-command')[0][0]).toBe(
      '/agent/provision/enroll-command?tenant=acme&target=docker&token=tok',
    );
  });

  test('says aloud that it is generating the command', async () => {
    serve({
      '/agent/provision/tenants': () => json(200, {tenants: ['acme']}),
      '/agent/provision/enroll-command': never,
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<DownloadsPage />);
    // the region is on the page, empty, before anything is asked
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    const docker = await screen.findByRole('button', {name: 'Docker'});
    await waitFor(() => expect(docker).toBeEnabled());
    await userEvent.click(docker);
    await waitFor(() =>
      expect(status).toHaveTextContent('Generating command…'),
    );
  });

  test('the error is an alert and describes the select', async () => {
    serve({
      '/agent/provision/tenants': () => json(200, {tenants: ['acme']}),
      '/agent/provision/enroll-command': () => json(500, {error: 'boom'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<DownloadsPage />);
    const select = screen.getByRole('combobox', {name: 'Tenant:'});
    expect(select).not.toHaveAttribute('aria-describedby');

    const docker = await screen.findByRole('button', {name: 'Docker'});
    await waitFor(() => expect(docker).toBeEnabled());
    await userEvent.click(docker);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Error generating the command');
    expect(select).toHaveAccessibleDescription(alert.textContent as string);
  });

  test('a tenant list that fails to load is announced too', async () => {
    serve({'/agent/provision/tenants': () => json(500, {error: 'boom'})});
    const {render} = rendererWith({gmp: createGmp()});
    render(<DownloadsPage />);
    const alert = await screen.findByRole('alert');
    expect(
      screen.getByRole('combobox', {name: 'Tenant:'}),
    ).toHaveAccessibleDescription(alert.textContent as string);
  });

  test('says aloud that the command was copied', async () => {
    serve({
      '/agent/provision/tenants': () => json(200, {tenants: ['acme']}),
      '/agent/provision/enroll-command': () => json(200, ENROLL),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<DownloadsPage />);
    const windows = await screen.findByRole('button', {name: 'Windows'});
    await waitFor(() => expect(windows).toBeEnabled());
    await userEvent.click(windows);
    await screen.findByText(ENROLL.command);

    // the region of the result is already on the page, empty, when the button
    // is pressed (next to the button; the region of "generating" is elsewhere)
    const copy = screen.getByRole('button', {name: 'Copy'});
    const status = within(copy.parentElement as HTMLElement).getByRole(
      'status',
    );
    expect(status).toBeEmptyDOMElement();
    await tabTo(userEvent, copy);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(status).toHaveTextContent('Copied ✓'));
    expect(await navigator.clipboard.readText()).toBe(ENROLL.command);
  });
});

describe('Feed update', () => {
  const STATUS = {
    state: 'idle',
    last_run: '2026-10-11 10:00:00',
    last_result: 'success',
    updated: ['nvt'],
    schedule: {enabled: true, frequency: 'weekly', weekday: 2, time: '03:00'},
  };

  test('the time field has its label, and the title is a heading', async () => {
    serve({'/feed-sync/status': () => json(200, STATUS)});
    const {render} = rendererWith({gmp: createGmp()});
    render(<FeedUpdateSection />);

    const time = await screen.findByLabelText('Time');
    expect(time.tagName).toBe('INPUT');
    expect(time).toHaveAttribute('type', 'time');
    await waitFor(() => expect(time).toHaveValue('03:00'));
    expect(
      screen.getByRole('heading', {level: 3, name: 'Feed update'}),
    ).toBeInTheDocument();
    // every field of the form is named
    expect(
      screen.getByRole('switch', {name: 'Enable automatic update'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', {name: 'Frequency'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', {name: 'Day of week'}),
    ).toBeInTheDocument();
  });

  test('says aloud that the schedule was saved', async () => {
    serve({
      '/feed-sync/status': () => json(200, STATUS),
      '/feed-sync/schedule': () => json(200, STATUS.schedule),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<FeedUpdateSection />);
    await screen.findByLabelText('Time');

    // the region is on the page before the save, so the change is announced; it
    // takes no room while empty (no gap slot in the row of the button)
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    expect(status).toHaveStyle({position: 'absolute'});
    await tabTo(userEvent, screen.getByRole('button', {name: 'Save schedule'}));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(status).toHaveTextContent('Saved'));
    expect(status).toHaveStyle({position: 'static'});
    expect(screen.getByRole('status')).toBe(status);
  });

  test('the error is an alert', async () => {
    serve({'/feed-sync/status': () => json(403, {error: 'forbidden'})});
    const {render} = rendererWith({gmp: createGmp()});
    render(<FeedUpdateSection />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No permission from this network',
    );
  });
});

describe('AI Providers', () => {
  const PROVIDERS = [
    {
      id: 'openrouter',
      name: 'OpenRouter',
      kind: 'openrouter',
      base_url: 'https://openrouter.ai/api/v1',
      model: 'x/free-model:free',
      eu_region: false,
      zdr: false,
      enabled: true,
      has_key: true,
      key_last4: 'abcd',
      data_policy_ack: true,
      data_policy_ack_by: 'ana',
      data_policy_ack_at: '2026-10-01T12:00:00Z',
    },
    {
      id: 'unorouter',
      name: 'UnoRouter',
      kind: 'unorouter',
      base_url: 'https://api.unorouter.com/v1',
      model: '',
      eu_region: false,
      zdr: false,
      enabled: false,
      has_key: false,
      data_policy_ack: false,
    },
    {
      id: 'legacy',
      name: 'Legacy',
      kind: 'openai_compatible',
      base_url: 'https://llm.example.com/v1',
      model: 'gpt-x',
      eu_region: true,
      zdr: true,
      enabled: false,
      has_key: true,
      key_last4: '1234',
    },
  ];

  const FREE_ONLY = {
    free_models_only: true,
    presets: ['openrouter', 'unorouter'],
  };
  const OPEN = {free_models_only: false, presets: []};

  const serveProviders = (
    policy: unknown,
    extra: Record<string, Handler> = {},
  ) =>
    serve({
      '/ai-providers/api/policy': () => json(200, policy),
      '/ai-providers/api/providers': () => json(200, {providers: PROVIDERS}),
      ...extra,
    });

  test('the page title is a heading and the loading is said aloud', async () => {
    serve({
      '/ai-providers/api/policy': never,
      '/ai-providers/api/providers': never,
    });
    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);
    expect(
      screen.getByRole('heading', {level: 2, name: 'AI Providers'}),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading...');
  });

  test('the region of the loading stays on the page when the loading ends', async () => {
    serveProviders(FREE_ONLY);
    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Loading...');

    await screen.findByRole('group', {name: 'OpenRouter'});
    // the same node, empty: the page does not hand a new region to the reader
    expect(status).toBeInTheDocument();
    expect(status).toBeEmptyDOMElement();
  });

  test('the fixed notice about free models is a note, not an alert', async () => {
    serveProviders(FREE_ONLY);
    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    const note = await screen.findByRole('note', {name: 'Free models only'});
    expect(note).toHaveTextContent(
      'Only the free models of OpenRouter and UnoRouter',
    );
    // a screen that is just shown must not interrupt the reader: the notice is
    // not an alert and is not inside one. The alert regions of the cards are on
    // the page, empty, waiting for a result, so "no alert" is "no alert with
    // text".
    expect(note.closest('[role="alert"]')).toBeNull();
    expect(within(note).queryAllByRole('alert')).toEqual([]);
    expect(said('alert')).toEqual([]);
  });

  test('each preset is a group named by its provider, with its fields labelled', async () => {
    serveProviders(FREE_ONLY);
    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    for (const name of ['OpenRouter', 'UnoRouter']) {
      const card = await screen.findByRole('group', {name});
      const inside = within(card);
      expect(inside.getByLabelText('API key')).toHaveAttribute(
        'type',
        'password',
      );
      expect(inside.getByRole('combobox', {name: 'Model'})).toBeInTheDocument();
      expect(
        inside.getByRole('checkbox', {name: /Free models may log/}),
      ).toBeInTheDocument();
      expect(inside.getByRole('switch', {name: /^Enable/})).toBeInTheDocument();
      expect(inside.getByRole('button', {name: 'Save'})).toBeInTheDocument();
    }
  });

  test('the form of the open policy has every field labelled', async () => {
    serveProviders(OPEN);
    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);
    await screen.findByText('Add provider');

    for (const label of ['Name', 'Base URL', 'Model']) {
      expect(screen.getByRole('textbox', {name: label})).toBeInTheDocument();
    }
    expect(
      screen.getByLabelText('API key (leave blank to keep the current one)'),
    ).toHaveAttribute('type', 'password');
    expect(screen.getByRole('combobox', {name: 'Type'})).toBeInTheDocument();
    for (const label of ['EU region', 'Zero data retention (ZDR)', 'Enabled']) {
      expect(screen.getByRole('switch', {name: label})).toBeInTheDocument();
    }
    expect(
      screen.getByRole('checkbox', {name: /Free models may log/}),
    ).toBeInTheDocument();
  });

  test('a saved preset is announced as a status, a failed one as an alert', async () => {
    let answer = 200;
    serveProviders(FREE_ONLY, {
      '/ai-providers/api/providers': (_url, init) =>
        init?.method === 'POST'
          ? answer === 200
            ? json(200, {provider: PROVIDERS[1]})
            : json(422, {error: 'ack required'})
          : json(200, {providers: PROVIDERS}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<AiProvidersPage />);
    const card = within(await screen.findByRole('group', {name: 'UnoRouter'}));
    const save = card.getByRole('button', {name: 'Save'});

    // both regions are on the card from the start, empty
    const status = card.getByRole('status');
    const alert = card.getByRole('alert');
    expect(status).toBeEmptyDOMElement();
    expect(alert).toBeEmptyDOMElement();

    await tabTo(userEvent, save);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(status).toHaveTextContent('Provider saved.'));
    expect(alert).toBeEmptyDOMElement();

    answer = 422;
    await userEvent.click(save);
    await waitFor(() => expect(alert).not.toBeEmptyDOMElement());
    expect(status).toBeEmptyDOMElement();

    // and the success again, after the error: still the same two nodes, each
    // with the role it had, so no region swaps its role between attempts
    answer = 200;
    await userEvent.click(save);
    await waitFor(() => expect(status).toHaveTextContent('Provider saved.'));
    expect(alert).toBeEmptyDOMElement();
    expect(card.getByRole('status')).toBe(status);
    expect(card.getByRole('alert')).toBe(alert);
  });

  test('the failure to list the models is an alert tied to the field', async () => {
    serveProviders(FREE_ONLY, {
      '/ai-providers/api/providers/openrouter/models': () =>
        json(500, {error: 'boom'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<AiProvidersPage />);
    const card = within(await screen.findByRole('group', {name: 'OpenRouter'}));
    const model = card.getByRole('combobox', {name: 'Model'});

    await userEvent.click(model);
    await waitFor(() => expect(model).toHaveAttribute('aria-invalid', 'true'));
    // the alert of the field is the one with text (the one of the card is empty)
    const alerts = card
      .getAllByRole('alert')
      .filter(region => region.textContent !== '');
    expect(alerts).toHaveLength(1);
    expect(model).toHaveAccessibleDescription(alerts[0].textContent as string);
  });

  test('the rows of the providers name the provider in Edit and Delete', async () => {
    serveProviders(OPEN);
    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);
    await screen.findByText('Add provider');

    for (const name of ['OpenRouter', 'UnoRouter', 'Legacy']) {
      const edit = screen.getByRole('button', {name: `Edit: ${name}`});
      expect(edit).toHaveTextContent('Edit');
      const del = screen.getByRole('button', {name: `Delete: ${name}`});
      expect(del).toHaveTextContent('Delete');
    }
  });

  test('the focus follows the delete question and goes back when it is dropped', async () => {
    serveProviders(OPEN, {
      '/ai-providers/api/providers/legacy': () => json(204, null),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<AiProvidersPage />);
    await screen.findByText('Add provider');
    // nothing takes the focus when the page opens
    expect(document.body).toHaveFocus();

    const remove = screen.getByRole('button', {name: 'Delete: Legacy'});
    await tabTo(userEvent, remove);
    await userEvent.keyboard('{Enter}');

    const question = await screen.findByRole('group', {
      name: /Delete the provider Legacy\? This cannot be undone\./,
    });
    const cancel = within(question).getByRole('button', {name: 'Cancel'});
    expect(cancel).toHaveFocus();

    // Cancel drops the question and the focus is back on the button that asked
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(
        screen.getByRole('button', {name: 'Delete: Legacy'}),
      ).toHaveFocus(),
    );
    expect(
      screen.queryByRole('group', {name: /Delete the provider/}),
    ).toBeNull();

    // asked again, the answer "Delete" is reached with Tab and sends the DELETE
    await userEvent.keyboard('{Enter}');
    const asked = await screen.findByRole('group', {
      name: /Delete the provider/,
    });
    await userEvent.tab({shift: true});
    const confirm = within(asked).getAllByRole('button', {name: 'Delete'})[0];
    expect(confirm).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(calls('/ai-providers/api/providers/legacy')).toHaveLength(1),
    );
    expect(calls('/ai-providers/api/providers/legacy')[0][1]?.method).toBe(
      'DELETE',
    );
    await waitFor(() => expect(said('status')).toEqual(['Provider deleted.']));
    // the button that was pressed left the page with the provider: the focus is
    // on the notice that says so (it is read with the focus), and not on the
    // top of the document
    expect(regionSaying('status', 'Provider deleted.')).toHaveFocus();
  });

  test('the notice takes the focus after a delete in the free-models layout too', async () => {
    serveProviders(FREE_ONLY, {
      '/ai-providers/api/providers/legacy': () => json(204, null),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<AiProvidersPage />);
    await screen.findByRole('group', {name: 'OpenRouter'});
    await userEvent.click(screen.getByRole('button', {name: 'Delete: Legacy'}));
    const asked = await screen.findByRole('group', {
      name: /Delete the provider/,
    });
    await userEvent.click(
      within(asked).getAllByRole('button', {name: 'Delete'})[0],
    );

    await waitFor(() => expect(said('status')).toEqual(['Provider deleted.']));
    expect(regionSaying('status', 'Provider deleted.')).toHaveFocus();
  });

  test('a failed delete is announced as an alert and the focus goes back to Cancel', async () => {
    serveProviders(OPEN, {
      '/ai-providers/api/providers/legacy': () => json(500, {error: 'boom'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<AiProvidersPage />);
    await screen.findByText('Add provider');
    await userEvent.click(screen.getByRole('button', {name: 'Delete: Legacy'}));
    const asked = await screen.findByRole('group', {
      name: /Delete the provider/,
    });
    const cancel = within(asked).getByRole('button', {name: 'Cancel'});
    await userEvent.click(
      within(asked).getAllByRole('button', {name: 'Delete'})[0],
    );

    await waitFor(() => expect(said('alert')).toHaveLength(1));
    expect(said('status')).toEqual([]);
    // the buttons were disabled while the request ran, which took the focus
    // away: once enabled again the focus goes back to "Cancel"
    await waitFor(() => expect(cancel).toHaveFocus());
    expect(
      screen.getByRole('group', {name: /Delete the provider/}),
    ).toBeInTheDocument();
  });

  describe('when the operator goes on to another field while the delete runs', () => {
    // The DELETE is held until the test lets it go; the operator confirms it
    // and then clicks into the "Name" field of the form.
    const startAndMoveOn = async (): Promise<{
      answer: (response: Response) => void;
      name: HTMLElement;
    }> => {
      let answer: (response: Response) => void = () => {};
      serveProviders(OPEN, {
        '/ai-providers/api/providers/legacy': () =>
          new Promise<Response>(resolve => {
            answer = resolve;
          }),
      });
      const {render} = rendererWith({gmp: createGmp()});
      const {userEvent} = render(<AiProvidersPage />);
      await screen.findByText('Add provider');
      await userEvent.click(
        screen.getByRole('button', {name: 'Delete: Legacy'}),
      );
      const asked = await screen.findByRole('group', {
        name: /Delete the provider/,
      });
      await userEvent.click(
        within(asked).getAllByRole('button', {name: 'Delete'})[0],
      );
      await waitFor(() =>
        expect(calls('/ai-providers/api/providers/legacy')).toHaveLength(1),
      );

      const name = screen.getByRole('textbox', {name: 'Name'});
      await userEvent.click(name);
      expect(name).toHaveFocus();
      return {answer: response => answer(response), name};
    };

    test('a delete that works does not take the focus from the field', async () => {
      const {answer, name} = await startAndMoveOn();

      answer(json(204, null));
      await waitFor(() =>
        expect(said('status')).toEqual(['Provider deleted.']),
      );
      expect(name).toHaveFocus();
      expect(regionSaying('status', 'Provider deleted.')).not.toHaveFocus();
    });

    test('a delete that fails does not take the focus from the field', async () => {
      const {answer, name} = await startAndMoveOn();

      answer(json(500, {error: 'boom'}));
      await waitFor(() => expect(said('alert')).toHaveLength(1));
      const asked = screen.getByRole('group', {name: /Delete the provider/});
      const cancel = within(asked).getByRole('button', {name: 'Cancel'});
      await waitFor(() => expect(cancel).toBeEnabled());
      expect(name).toHaveFocus();
      expect(cancel).not.toHaveFocus();
    });
  });

  test('the load error is an alert', async () => {
    serve({
      '/ai-providers/api/policy': () => json(500, {error: 'boom'}),
      '/ai-providers/api/providers': () => json(500, {error: 'boom'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

describe('Language switch', () => {
  // jsdom has no layout, so Mantine never gets the position of the dropdown and
  // keeps it display:none: the menu is queried with { hidden: true } here.
  const hidden = {hidden: true};

  const renderSwitch = (language = 'pt_BR') => {
    const setLanguage = testing.fn().mockResolvedValue(undefined);
    const {render} = rendererWith({language: {language, setLanguage}});
    return {...render(<LanguageSwitch />), setLanguage};
  };

  test('the button has a name of its own, not only a tooltip', () => {
    renderSwitch();
    const button = screen.getByRole('button', {name: 'Select language'});
    expect(button).toHaveAttribute('aria-label', 'Select language');
    expect(button).toHaveAttribute('aria-haspopup', 'menu');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    // the flag is a drawing: it has no name and assistive technology skips it
    for (const flag of button.querySelectorAll('svg')) {
      expect(flag).toHaveAttribute('aria-hidden', 'true');
    }
  });

  test('opens from the keyboard and tells the languages and the current one', async () => {
    const {userEvent} = renderSwitch('es');
    const button = screen.getByRole('button', {name: 'Select language'});
    await tabTo(userEvent, button);
    await userEvent.keyboard('{Enter}');

    // the menu is named by the button that opened it (the name of a display:none
    // element is empty for the DOM, so the link is what is asserted)
    const menu = await screen.findByRole('menu', hidden);
    expect(menu).toHaveAttribute('aria-labelledby', button.id);
    expect(button.id).not.toBe('');
    const items = within(menu).getAllByRole('menuitem', hidden);
    expect(items.map(i => i.textContent)).toEqual([
      'Português (Brasil)',
      'Español',
      'English',
    ]);
    // each name is in its own language
    expect(
      items.map(i => i.querySelector('[lang]')?.getAttribute('lang')),
    ).toEqual(['pt-BR', 'es', 'en']);
    // the current one is told, not only shown in bold
    expect(items.map(i => i.getAttribute('aria-current'))).toEqual([
      null,
      'true',
      null,
    ]);
    for (const flag of menu.querySelectorAll('svg')) {
      expect(flag).toHaveAttribute('aria-hidden', 'true');
    }
  });

  test('picks a language with the arrow keys and Enter', async () => {
    const {userEvent, setLanguage} = renderSwitch('pt_BR');
    await tabTo(
      userEvent,
      screen.getByRole('button', {name: 'Select language'}),
    );
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menu', hidden);

    // the first arrow lands on the first item: pt-BR, es, en
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(
      screen.getByRole('menuitem', {name: 'English', ...hidden}),
    ).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(setLanguage).toHaveBeenCalledWith('en');
  });

  test('Escape closes the menu and the focus returns to the button', async () => {
    const {userEvent} = renderSwitch();
    const button = screen.getByRole('button', {name: 'Select language'});
    await tabTo(userEvent, button);
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('menu', hidden);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu', hidden)).toBeNull());
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
});

describe('Login', () => {
  const submit = testing.fn();

  test('the fields are labelled and the error is an alert', async () => {
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(
      <LoginForm
        error="Login Failed. Invalid password or username."
        onGuestLoginClick={testing.fn()}
        onSubmit={submit}
      />,
    );

    const user = screen.getByLabelText('Username');
    const password = screen.getByLabelText('Password');
    expect(user).toHaveAttribute('name', 'username');
    expect(password).toHaveAttribute('name', 'password');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Login Failed. Invalid password or username.',
    );

    // Tab order: username, password, Sign in; Enter on the button submits
    expect(user).toHaveFocus();
    await userEvent.type(user, 'ana');
    await userEvent.tab();
    expect(password).toHaveFocus();
    await userEvent.type(password, 'secret');
    await userEvent.tab();
    expect(screen.getByRole('button', {name: 'Sign in'})).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(submit).toHaveBeenCalledWith('ana', 'secret');
  });

  test('without an error the alert region is on the page, empty, and no field is marked', () => {
    const {render} = rendererWith({gmp: createGmp()});
    render(<LoginForm onGuestLoginClick={testing.fn()} onSubmit={submit} />);
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    expect(screen.queryByTestId('error')).not.toBeInTheDocument();
    for (const field of ['Username', 'Password']) {
      const input = screen.getByLabelText(field);
      expect(input).not.toHaveAttribute('aria-invalid', 'true');
      expect(input).not.toHaveAttribute('aria-describedby');
    }
  });

  test('the error is in an alert region that was on the page before it, and both fields are invalid and described by it', () => {
    const {render} = rendererWith({gmp: createGmp()});
    const view = render(
      <LoginForm onGuestLoginClick={testing.fn()} onSubmit={submit} />,
    );
    const region = screen.getByRole('alert');
    expect(region).toBeEmptyDOMElement();

    view.rerender(
      <LoginForm
        error="Login Failed. Invalid password or username."
        onGuestLoginClick={testing.fn()}
        onSubmit={submit}
      />,
    );
    // the same node, now with the message
    expect(screen.getByRole('alert')).toBe(region);
    expect(region).toHaveTextContent(
      'Login Failed. Invalid password or username.',
    );
    for (const field of ['Username', 'Password']) {
      const input = screen.getByLabelText(field);
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAccessibleDescription(
        'Login Failed. Invalid password or username.',
      );
    }
  });

  describe('the page', () => {
    const MESSAGE = 'Login Failed. Invalid password or username.';
    const denied = () =>
      new ResponseRejection({status: 401} as XMLHttpRequest, 'denied');

    const openLoginPage = (login: ReturnType<typeof testing.fn>) => {
      const gmp = {
        ...createGmp(),
        settings: {},
        login,
        user: {currentSettings: testing.fn().mockRejectedValue(new Error('x'))},
      };
      const {render} = rendererWith({gmp, router: true});
      return render(<LoginPage />);
    };

    const signIn = async (user: User) => {
      await user.type(screen.getByLabelText('Username'), 'ana');
      await user.type(screen.getByLabelText('Password'), 'wrong');
      await user.click(screen.getByRole('button', {name: 'Sign in'}));
    };

    test('the same wrong credentials sent twice are told twice: the message leaves the region and comes back', async () => {
      const login = testing.fn().mockImplementation(async () => {
        // the server takes a moment to answer
        await new Promise(resolve => setTimeout(resolve, 20));
        throw denied();
      });
      const {userEvent} = openLoginPage(login);
      const region = screen.getByRole('alert');

      // what goes in and out of the region: an assistive technology announces
      // what is put INTO a live region, so a message that stays there is silent
      const log: string[] = [];
      const observer = new MutationObserver(records => {
        for (const record of records) {
          record.removedNodes.forEach(() => log.push('out'));
          record.addedNodes.forEach(() => log.push('in'));
        }
      });
      observer.observe(region, {childList: true, subtree: true});

      try {
        await signIn(userEvent);
        await waitFor(() => expect(region).toHaveTextContent(MESSAGE));
        expect(log).toEqual(['in']);

        // the same credentials again: nothing about the message changes, but the
        // region is cleared when the new attempt starts and told again when it fails
        await userEvent.click(screen.getByRole('button', {name: 'Sign in'}));
        await waitFor(() => expect(login).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(log).toEqual(['in', 'out', 'in']));
        expect(region).toHaveTextContent(MESSAGE);
        expect(screen.getAllByRole('alert')).toEqual([region]);
      } finally {
        observer.disconnect();
      }
    });

    test('the fields are marked while the error is there and are not while the next attempt runs', async () => {
      let release: () => void = () => {};
      let attempts = 0;
      const login = testing.fn().mockImplementation(async () => {
        attempts++;
        if (attempts === 1) {
          throw denied();
        }
        await new Promise<void>(resolve => {
          release = resolve;
        });
        throw denied();
      });
      const {userEvent} = openLoginPage(login);

      await signIn(userEvent);
      const user = screen.getByLabelText('Username');
      await waitFor(() => expect(user).toHaveAttribute('aria-invalid', 'true'));
      expect(user).toHaveAccessibleDescription(MESSAGE);

      // the next attempt is on its way: the old message is gone from the region
      // and from the fields
      await userEvent.click(screen.getByRole('button', {name: 'Sign in'}));
      await waitFor(() => expect(login).toHaveBeenCalledTimes(2));
      expect(screen.getByRole('alert')).toBeEmptyDOMElement();
      expect(user).not.toHaveAttribute('aria-invalid', 'true');
      expect(user).not.toHaveAttribute('aria-describedby');

      release();
      await waitFor(() => expect(user).toHaveAttribute('aria-invalid', 'true'));
    });
  });

  test('the logo is named after the product it shows', () => {
    const {render} = rendererWith({
      gmp: createGmp({vendorTitle: 'Suricatoos'}),
    });
    render(<LoginLogo />);
    expect(screen.getByRole('img', {name: 'Suricatoos'})).toBeInTheDocument();
  });

  test('without a configured title the logo keeps the upstream text', () => {
    const {render} = rendererWith({gmp: createGmp()});
    render(<LoginLogo />);
    expect(screen.getByRole('img', {name: 'OPENVAS'})).toBeInTheDocument();
  });
});

describe('Dashboard icons', () => {
  test('the buttons that have only an icon are named in the language of the page', async () => {
    const {render} = rendererWith({gmp: createGmp()});
    const onFilter = testing.fn();
    const onDownload = testing.fn();
    const setState = testing.fn();
    const {userEvent} = render(
      <DataDisplayIcons
        setState={setState}
        onDownloadSvgClick={onDownload}
        onSelectFilterClick={onFilter}
      />,
    );

    // the name comes from aria-label: the generic one the icon brings
    // ("Filter Icon") is English and says nothing about what the button does
    const filter = screen.getByRole('button', {name: 'Select Filter'});
    const download = screen.getByRole('button', {name: 'Download SVG'});
    const legend = screen.getByRole('button', {name: 'Toggle Legend'});
    expect(filter).toHaveAttribute('aria-label', 'Select Filter');
    expect(download).toHaveAttribute('aria-label', 'Download SVG');
    expect(legend).toHaveAttribute('aria-label', 'Toggle Legend');

    await tabTo(userEvent, filter);
    await userEvent.keyboard('{Enter}');
    expect(onFilter).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    expect(download).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onDownload).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    expect(legend).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(setState).toHaveBeenCalledTimes(1);
  });
});

describe('Theme CSS', () => {
  const theme = fs.readFileSync(
    path.join(process.cwd(), 'public/suricatoos-theme.css'),
    'utf8',
  );

  // An outline taken off needs a visible substitute, and checkboxes and radios
  // (whose border does not change when they are checked) keep their ring.
  describe('focus', () => {
    const outlineOff = cssRules(theme)
      .filter(rule =>
        rule.declarations.some(
          d =>
            d.prop === 'outline' &&
            /^(none|0|0px)$/i.test(d.value.replace(/!important/i, '').trim()),
        ),
      )
      .map(rule => ({
        selector: rule.selector,
        props: rule.declarations.map(d => d.prop),
      }));

    test('there is a rule that takes the outline off the text fields', () => {
      expect(outlineOff.length).toBeGreaterThan(0);
    });

    test('a rule that takes the outline off draws the border and a halo instead', () => {
      for (const {selector, props} of outlineOff) {
        expect(props, selector).toContain('border-color');
        expect(props, selector).toContain('box-shadow');
      }
    });

    const focused = (html: string) => {
      document.body.innerHTML = html;
      const element = document.body.firstElementChild as HTMLElement;
      element.focus();
      expect(element).toHaveFocus();
      return element;
    };
    const outlineTakenOff = (element: Element) =>
      outlineOff.some(({selector}) => element.matches(selector));

    test.each([
      '<input type="text">',
      '<input type="password">',
      '<input type="time">',
      '<textarea></textarea>',
      '<select><option>a</option></select>',
      '<input class="mantine-Input-input mantine-Select-input" readonly>',
    ])('the outline of %s is replaced by the ring of the accent', html => {
      expect(outlineTakenOff(focused(html))).toBe(true);
    });

    test.each([
      '<input type="checkbox">',
      '<input type="radio">',
      '<button>ok</button>',
      '<a href="/x">ok</a>',
      '<div tabindex="0"></div>',
    ])('%s keeps its focus ring', html => {
      expect(outlineTakenOff(focused(html))).toBe(false);
    });
  });
});

describe('Theme CSS: the ring of the notice that takes the focus by code', () => {
  const theme = fs.readFileSync(
    path.join(process.cwd(), 'public/suricatoos-theme.css'),
    'utf8',
  );
  // the rules for a live region that can take the focus by code (tabindex=-1)
  const ringRules = cssRules(theme).filter(rule =>
    /\[role=['"]?(status|alert)['"]?\]\[tabindex=['"]?-1['"]?\]:focus-visible/.test(
      rule.selector,
    ),
  );

  test('there is a rule, and it draws the accent of the theme, not the ring of the browser', () => {
    expect(ringRules.length).toBeGreaterThan(0);
    for (const rule of ringRules) {
      const outline = rule.declarations.find(d => d.prop === 'outline');
      expect(outline?.value, rule.selector).toMatch(
        /^2px solid var\(--sur-accent\)/,
      );
      // set apart from the text, so the ring does not cover it
      expect(
        rule.declarations.some(d => d.prop === 'outline-offset'),
        rule.selector,
      ).toBe(true);
    }
  });

  test('the ring is for the keyboard only: every selector of the rule ends with :focus-visible', () => {
    expect(ringRules.length).toBeGreaterThan(0);
    for (const rule of ringRules) {
      for (const selector of rule.selector.split(',').map(s => s.trim())) {
        expect(selector).toMatch(/:focus-visible$/);
      }
    }
  });

  // the cases below write straight into the body
  afterEach(() => {
    document.body.innerHTML = '';
  });

  // jsdom does not know :focus-visible: the selector is tried as :focus
  const reaches = (element: Element) =>
    ringRules.some(rule =>
      rule.selector
        .split(',')
        .some(selector =>
          element.matches(selector.replace(':focus-visible', ':focus')),
        ),
    );

  const focused = (html: string) => {
    document.body.innerHTML = html;
    const element = document.body.firstElementChild as HTMLElement;
    element.focus();
    expect(element).toHaveFocus();
    return element;
  };

  test.each([
    '<div role="status" tabindex="-1"></div>',
    '<div role="alert" tabindex="-1"></div>',
  ])('%s gets the ring', html => {
    expect(reaches(focused(html))).toBe(true);
  });

  test.each([
    '<div role="status"></div>',
    '<button tabindex="-1">ok</button>',
    '<div tabindex="-1"></div>',
    '<a role="status" href="/x"></a>',
  ])('%s is not touched', html => {
    document.body.innerHTML = html;
    expect(reaches(document.body.firstElementChild as Element)).toBe(false);
  });

  test('the live region of the page that takes the focus after a delete is one of them', async () => {
    const {render} = rendererWith({});
    render(
      <LiveRegion role="status" tabIndex={-1}>
        Provider deleted.
      </LiveRegion>,
    );
    const region = screen.getByRole('status');
    region.focus();
    expect(region).toHaveFocus();
    expect(reaches(region)).toBe(true);
  });
});

describe('Theme CSS: contrast of controls and icons', () => {
  const theme = fs.readFileSync(
    path.join(process.cwd(), 'public/suricatoos-theme.css'),
    'utf8',
  );
  const rules = cssRules(theme);
  const selectorsOf = (rule: {selector: string}) =>
    rule.selector.split(',').map(selector => selector.trim());
  // The items of a :where( a, b, c ) list, each as one line: the selector engine
  // of jsdom does not take :where(), so the items are tried one by one.
  const whereItems = (selector: string): string[] => {
    const inner = selector
      .trim()
      .replace(/^:where\(/, '')
      .replace(/\)$/, '');
    const items: string[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < inner.length; i++) {
      if (inner[i] === '(') {
        depth++;
      } else if (inner[i] === ')') {
        depth--;
      } else if (inner[i] === ',' && depth === 0) {
        items.push(inner.slice(start, i));
        start = i + 1;
      }
    }
    items.push(inner.slice(start));
    return items.map(item => item.replace(/\s+/g, ' ').trim());
  };
  // (jsdom does not know :focus-within either: that part of an item is left out
  // here and read as text in its own test)
  const reachesWhere = (rule: {selector: string}, element: Element) =>
    whereItems(rule.selector).some(item =>
      element.matches(item.replace(':not(:focus-within)', '')),
    );
  // rules that set the property to something that follows the theme
  const painting = (prop: string) =>
    rules.filter(rule =>
      rule.declarations.some(
        d => d.prop === prop && d.value.includes('var(--sur-'),
      ),
    );

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('the boundary of the form controls', () => {
    // the rule of the fields, selects and boxes (the one of the off track of a
    // switch is another)
    const boundary = painting('border-color').filter(
      rule =>
        rule.selector.startsWith(':where(') &&
        rule.declarations.some(
          d =>
            d.prop === 'border-color' &&
            d.value.includes('--sur-control-border'),
        ),
    );

    test('one rule draws it, with the color of the theme', () => {
      expect(boundary).toHaveLength(1);
    });

    test('it has no specificity of its own, so the ring of the focus (section 9) and the error state of Mantine win over it', () => {
      expect(boundary[0].selector.startsWith(':where(')).toBe(true);
    });

    test.each([
      '<input type="text">',
      '<select><option>a</option></select>',
      '<textarea></textarea>',
      '<input class="mantine-Input-input">',
    ])(
      '%s has its own ring, not the boundary, while it has the focus',
      html => {
        document.body.innerHTML = html;
        const element = document.body.firstElementChild as HTMLElement;
        expect(boundary.some(rule => reachesWhere(rule, element))).toBe(true);
        element.focus();
        expect(element).toHaveFocus();
        expect(boundary.some(rule => reachesWhere(rule, element))).toBe(false);
      },
    );

    test('the wrapper of a password field (focused through its input) is left alone while the input has the focus', () => {
      // jsdom does not know :focus-within: the item of the rule is what is read
      const wrapper = whereItems(boundary[0].selector).find(item =>
        item.startsWith('.mantine-Input-input'),
      );
      expect(wrapper).toContain(':not(:focus-within)');
    });

    test.each([
      '<input type="text">',
      '<input type="password">',
      '<input type="time">',
      '<textarea></textarea>',
      '<select><option>a</option></select>',
      '<input class="mantine-Input-input mantine-Select-input" readonly>',
      '<div class="mantine-Input-input mantine-PasswordInput-input"></div>',
      '<input type="checkbox" class="mantine-Checkbox-input">',
      '<input type="radio" class="mantine-Radio-radio">',
    ])('%s gets the boundary', html => {
      document.body.innerHTML = html;
      const element = document.body.firstElementChild as Element;
      expect(boundary.some(rule => reachesWhere(rule, element))).toBe(true);
    });

    test.each([
      '<input type="text" disabled>',
      '<input type="text" data-error="true">',
      '<input type="checkbox">',
      '<button>ok</button>',
    ])('%s is not touched', html => {
      document.body.innerHTML = html;
      const element = document.body.firstElementChild as Element;
      expect(boundary.some(rule => reachesWhere(rule, element))).toBe(false);
    });

    // the rule of the off track of a switch (the one of the fields is another)
    const offTrack = painting('background-color').find(r =>
      selectorsOf(r).some(selector =>
        selector.includes('.mantine-Switch-input'),
      ),
    );

    test('the off track of a switch is painted with the color of the theme', () => {
      expect(
        offTrack?.declarations.find(d => d.prop === 'background-color')?.value,
      ).toContain('--sur-control-border');
    });

    // the switch of the feed schedule, as the page draws it
    test.each([
      [false, true],
      [true, false],
    ])(
      'with the switch enabled=%s the rule reaches its track: %s',
      async (enabled, reached) => {
        serve({
          '/feed-sync/status': () =>
            json(200, {
              state: 'idle',
              last_run: '2026-10-11 10:00:00',
              last_result: 'success',
              updated: ['nvt'],
              schedule: {
                enabled,
                frequency: 'weekly',
                weekday: 2,
                time: '03:00',
              },
            }),
        });
        const {render} = rendererWith({gmp: createGmp()});
        render(<FeedUpdateSection />);
        const input = await screen.findByRole('switch', {
          name: 'Enable automatic update',
        });
        await waitFor(() => expect(input).toHaveProperty('checked', enabled));
        const track = input
          .closest('.mantine-Switch-root')
          ?.querySelector('.mantine-Switch-track') as Element;
        expect(track).not.toBeNull();
        expect(
          selectorsOf(offTrack as {selector: string}).some(selector =>
            track.matches(selector),
          ),
        ).toBe(reached);
      },
    );
  });

  describe('the icons of the sort buttons of the tables', () => {
    const stroke = painting('stroke');

    const reaches = (svg: string) => {
      document.body.innerHTML = `<table><thead><tr><th>${svg}</th></tr></thead></table>`;
      const element = document.querySelector('svg') as Element;
      return stroke.some(rule =>
        selectorsOf(rule).some(selector => element.matches(selector)),
      );
    };

    test('the black one (not sorted) takes the dimmed color', () => {
      expect(reaches('<svg stroke="black"></svg>')).toBe(true);
    });

    test('the one of the sorted column takes the accent as text', () => {
      expect(reaches('<svg stroke="var(--mantine-color-green-5)"></svg>')).toBe(
        true,
      );
    });

    test('an icon with a color of its own is left alone', () => {
      expect(reaches('<svg stroke="#d5383c"></svg>')).toBe(false);
    });
  });

  describe('the login', () => {
    test('the text that Mantine puts under a field is for assistive technology only', () => {
      const selector = '[data-suricatoos-login] .mantine-InputWrapper-error';
      // exactly this selector: one that only starts like it would be a prefix match
      const rule = rules.find(r =>
        r.selector
          .split(',')
          .map(s => s.trim())
          .includes(selector),
      );
      expect(rule).toBeDefined();
      const props = Object.fromEntries(
        (rule?.declarations ?? []).map(d => [d.prop, d.value]),
      );
      // visually hidden, still in the accessibility tree (not display:none)
      expect(props.position).toMatch(/^absolute/);
      expect(props.clip).toBeDefined();
      expect(props['overflow']).toMatch(/^hidden/);
      expect(props.display).toBeUndefined();
      expect(props.visibility).toBeUndefined();

      // and the selector reaches what the form draws: the text under each of the
      // two fields, which sit inside the element that carries the attribute
      const {render} = rendererWith({gmp: createGmp()});
      const {container} = render(
        <LoginForm
          error="Login Failed. Invalid password or username."
          onGuestLoginClick={testing.fn()}
          onSubmit={testing.fn()}
        />,
      );
      expect(container.querySelectorAll(selector)).toHaveLength(2);
    });

    test('the eye that shows the password takes the dimmed color', () => {
      const selector =
        '[data-suricatoos-login] .mantine-PasswordInput-visibilityToggle svg';
      const rule = rules.find(r =>
        r.selector
          .split(',')
          .map(s => s.trim())
          .includes(selector),
      );
      expect(
        rule?.declarations.find(d => d.prop === 'stroke')?.value,
      ).toContain('var(--sur-text-dim)');

      // and the selector reaches the eye of the form (inside the element that
      // carries the attribute)
      const {render} = rendererWith({gmp: createGmp()});
      const {container} = render(
        <LoginForm onGuestLoginClick={testing.fn()} onSubmit={testing.fn()} />,
      );
      expect(container.querySelectorAll(selector)).toHaveLength(1);
    });
  });
});

describe('LiveRegion', () => {
  test('is rendered empty, with no room: the text goes in after it is mounted', () => {
    // a render that runs no effects shows what the region is before its text
    expect(
      renderToStaticMarkup(<LiveRegion role="status">hello</LiveRegion>),
    ).toBe('<div role="status" style="position:absolute"></div>');
  });

  test('takes the text and gives it back in the same node, with a role that does not change', () => {
    const {render} = rendererWith({});
    const view = render(<LiveRegion role="alert">one</LiveRegion>);
    const region = screen.getByRole('alert');
    expect(region).toHaveTextContent('one');
    expect(region).toHaveStyle({position: 'static'});

    view.rerender(<LiveRegion role="alert">{''}</LiveRegion>);
    expect(screen.getByRole('alert')).toBe(region);
    expect(region).toBeEmptyDOMElement();
    expect(region).toHaveStyle({position: 'absolute'});

    view.rerender(
      <LiveRegion role="alert">
        <p>two</p>
      </LiveRegion>,
    );
    expect(screen.getByRole('alert')).toBe(region);
    expect(region).toHaveTextContent('two');
    expect(region).toHaveStyle({position: 'static'});
  });
});
