/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// What the screens of the Suricatoos patch say and do when something goes wrong
// or is not there: an error is shown in the context where it happened (agents,
// activate agent), the AI page has a title and shows what the server explained,
// the copy button works in a page without the clipboard (HTTP), and the colors
// of the screens are the ones of the theme. Queries go by role and name.

/* eslint-disable @typescript-eslint/naming-convention --
   the keys of the fixtures and of the routes mirror the JSON and the paths of the API */

/// <reference types="node" />

import {notifications} from '@mantine/notifications';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  testing,
} from '@gsa/testing';
import {rendererWith, screen, wait, waitFor, within} from 'web/testing';
import fs from 'node:fs';
import path from 'node:path';
import {createSession} from 'gmp/testing';
import {DEFAULT_SEVERITY_RATING} from 'gmp/utils/severity';
import ErrorContainer from 'web/components/error/ErrorContainer';
import ErrorPanel from 'web/components/error/ErrorPanel';
import FeedSyncNotification from 'web/components/notification/FeedSyncNotification/FeedSyncNotification';
import InfoPanel from 'web/components/panel/InfoPanel';
import AiProvidersPage from 'web/pages/ai-providers/AiProvidersPage';
import DownloadsPage from 'web/pages/downloads/DownloadsPage';
import EndpointAgentsPage from 'web/pages/endpoint-agents/EndpointAgentsPage';
import FeedUpdateSection from 'web/pages/extras/FeedUpdateSection';
import LoginForm from 'web/pages/login/LoginForm';
import LoginPage from 'web/pages/login/LoginPage';
import {setError} from 'web/store/feedStatus/actions';
import {
  cssRules,
  selectorItems,
  specificity,
  winningValue,
} from 'web/testing/suricatoos-css';

type Handler = (url: URL, init?: RequestInit) => Response | Promise<Response>;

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

const calls = (path: string) =>
  fetchMock.mock.calls.filter(
    ([input]) =>
      new URL(String(input as string), 'http://localhost').pathname === path,
  );

const createGmp = (settings: Record<string, unknown> = {}) => ({
  settings: {
    severityRating: DEFAULT_SEVERITY_RATING,
    vendorTitle: 'Suricatoos',
    ...settings,
  },
  session: createSession({token: 'tok', timezone: 'UTC', username: 'ana'}),
});

// What the live regions of a page say now (they are on the page, empty, until
// there is something to say).
const said = (role: 'status' | 'alert', root: HTMLElement = document.body) =>
  within(root)
    .queryAllByRole(role)
    .map(region => region.textContent ?? '')
    .filter(text => text !== '');

beforeEach(() => {
  fetchMock.mockReset();
  testing.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  testing.unstubAllGlobals();
  notifications.clean();
});

// WCAG contrast of two opaque colors given as rgb(...)
const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminanceOf = (rgb: string): number => {
  const [r, g, b] = (/rgba?\(([^)]*)\)/.exec(rgb)?.[1] ?? '0,0,0')
    .split(',')
    .map(Number);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

function ratio(fg: string, bg: string): number {
  const [a, b] = [luminanceOf(fg), luminanceOf(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

// The CSS that styled-components wrote for an element: the declarations of the
// rules whose selector is one of its classes. The var() of the theme is not
// resolved in jsdom, so what is checked is which color the component asks for.
const cssOf = (element: Element): string => {
  const sheet = [...document.head.querySelectorAll('style')]
    .map(style => style.textContent ?? '')
    .join('\n');
  return [...element.classList]
    .flatMap(name => [
      ...sheet.matchAll(new RegExp(`\\.${name}\\s*\\{([^}]*)\\}`, 'g')),
    ])
    .map(match => match[1])
    .join(' ');
};

const agent = (host: string, status: string) => ({
  host,
  task: `Agent ${host}`,
  task_id: `t-${host}`,
  severity: 5.4,
  threat: 'Medium',
  findings: 2,
  critical: 0,
  high: 0,
  medium: 2,
  low: 0,
  last_report: '2026-10-10T10:00:00Z',
  report_id: `r-${host}`,
  reports: 1,
  last_seen: '2026-10-11T10:00:00Z',
  online: status === 'online',
  status,
});

const AGENTS = [
  agent('srv-web-01', 'online'),
  agent('srv-db-02', 'offline'),
  agent('srv-app-03', 'unknown'),
];

const ENROLL = {
  tenant: 'acme',
  target: 'windows',
  command: 'iwr https://scanner.example/install.ps1 | iex',
  server: 's',
  ca_pin: 'p',
  token_id: 'k',
  max_uses: 5,
  expires_at: '2026-10-20T12:00:00Z',
};

// Activate Agent, with the tenants loaded
const openActivate = async (routes: Record<string, Handler>) => {
  serve({
    '/agent/provision/tenants': () => json(200, {tenants: ['acme', 'beta']}),
    ...routes,
  });
  const {render} = rendererWith({gmp: createGmp()});
  const view = render(<DownloadsPage />);
  const select = screen.getByRole('combobox', {name: 'Tenant:'});
  await waitFor(() =>
    expect(within(select).getAllByRole('option')).toHaveLength(3),
  );
  return {...view, select};
};

const generate = async (
  view: Awaited<ReturnType<typeof openActivate>>,
  platform = 'Windows',
) => {
  await view.userEvent.selectOptions(view.select, 'acme');
  await view.userEvent.click(screen.getByRole('button', {name: platform}));
};

// Activate Agent with a command on the page
const withCommand = async () => {
  const view = await openActivate({
    '/agent/provision/enroll-command': () => json(200, ENROLL),
  });
  await generate(view);
  await screen.findByText(ENROLL.command);
  return view;
};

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
];
const FREE_ONLY = {
  free_models_only: true,
  presets: ['openrouter', 'unorouter'],
};
const OPEN = {free_models_only: false, presets: []};

const serveProviders = (policy: unknown, save: Handler) =>
  serve({
    '/ai-providers/api/policy': () => json(200, policy),
    '/ai-providers/api/providers': (url, init) =>
      init?.method === 'POST'
        ? save(url, init)
        : json(200, {providers: PROVIDERS}),
  });

describe('Endpoint Agents: errors in their context', () => {
  const scanNowOf = async (host: string) =>
    screen.findByRole('button', {name: `Scan now: ${host}`});

  test('a scan that fails is told for its host, and not as an error of loading the agents', async () => {
    serve({
      '/agents/data.json': () => json(200, AGENTS),
      '/agents/scan': () => json(502, {error: 'gvmd is not answering'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<EndpointAgentsPage />);

    await userEvent.click(await scanNowOf('srv-web-01'));

    await waitFor(() =>
      expect(said('alert')).toEqual([
        'Error requesting the scan of srv-web-01: gvmd is not answering',
      ]),
    );
    expect(screen.queryByText(/Error loading the agents/)).toBeNull();
    // the agents were loaded: the table is still there
    expect(screen.getByText('srv-db-02')).toBeInTheDocument();
  });

  test('the error of a scan goes away when the next scan is asked, and the table keeps polling', async () => {
    let answer = 502;
    serve({
      '/agents/data.json': () => json(200, AGENTS),
      '/agents/scan': () =>
        answer === 200 ? json(200, {}) : json(answer, {error: 'busy'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<EndpointAgentsPage />);

    await userEvent.click(await scanNowOf('srv-web-01'));
    await waitFor(() => expect(said('alert')).toHaveLength(1));

    answer = 200;
    await userEvent.click(await scanNowOf('srv-db-02'));
    await waitFor(() => expect(calls('/agents/scan')).toHaveLength(2));
    // (the toast that says the scan was requested is an alert too)
    await waitFor(() =>
      expect(
        said('alert').filter(text => text.includes('Error requesting')),
      ).toEqual([]),
    );
    expect(screen.getByText('srv-web-01')).toBeInTheDocument();
  });

  test('a session that expires in the middle of a scan is still the message of the session', async () => {
    serve({
      '/agents/data.json': () => json(200, AGENTS),
      '/agents/scan': () => json(401, {error: 'no session'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<EndpointAgentsPage />);

    await userEvent.click(await scanNowOf('srv-web-01'));

    await waitFor(() =>
      expect(said('alert')).toEqual([
        'Session expired. Sign in again to see the endpoint agents.',
      ]),
    );
  });
});

describe('Activate Agent: errors in their context', () => {
  test('a tenant list that fails to load says it is about the tenants', async () => {
    serve({
      '/agent/provision/tenants': () => json(502, {error: 'tenants are down'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    render(<DownloadsPage />);

    await waitFor(() =>
      expect(said('alert')).toEqual([
        'Error loading the tenants: tenants are down',
      ]),
    );
    expect(screen.queryByText(/generating the command/)).toBeNull();
  });

  test('a command that fails to generate says it is about the command, and the tenants stay', async () => {
    const view = await openActivate({
      '/agent/provision/enroll-command': () =>
        json(502, {error: 'no token left'}),
    });
    await generate(view);

    await waitFor(() =>
      expect(said('alert')).toEqual([
        'Error generating the command: no token left',
      ]),
    );
    expect(screen.queryByText(/loading the tenants/)).toBeNull();
    expect(within(view.select).getAllByRole('option')).toHaveLength(3);
  });

  test('the error of the command goes away when another tenant is picked', async () => {
    const view = await openActivate({
      '/agent/provision/enroll-command': () =>
        json(502, {error: 'no token left'}),
    });
    await generate(view);
    await waitFor(() => expect(said('alert')).toHaveLength(1));

    await view.userEvent.selectOptions(view.select, 'beta');
    expect(said('alert')).toEqual([]);
  });

  test('an expired session is the message of the session, for the tenants and for the command', async () => {
    serve({
      '/agent/provision/tenants': () => json(401, {error: 'no session'}),
    });
    const {render} = rendererWith({gmp: createGmp()});
    render(<DownloadsPage />);
    await waitFor(() =>
      expect(said('alert')).toEqual([
        'Session expired. Sign in again to activate agents.',
      ]),
    );
  });

  test('both errors describe the tenant select', async () => {
    const view = await openActivate({
      '/agent/provision/enroll-command': () =>
        json(502, {error: 'no token left'}),
    });
    await generate(view);
    await waitFor(() => expect(said('alert')).toHaveLength(1));
    expect(view.select).toHaveAccessibleDescription(said('alert')[0]);
  });
});

describe('Activate Agent: copy', () => {
  // The page of an HTTP address has no navigator.clipboard: the browser only
  // gives it to a secure context.
  const withoutClipboard = () =>
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
    Reflect.deleteProperty(document, 'execCommand');
    window.getSelection()?.removeAllRanges();
  });

  test('in a page without the clipboard the button selects the command and says how to copy it', async () => {
    const view = await withCommand();
    withoutClipboard();

    await view.userEvent.click(screen.getByRole('button', {name: 'Copy'}));

    expect(window.getSelection()?.toString()).toEqual(ENROLL.command);
    await waitFor(() =>
      expect(said('status')).toContain(
        'The command is selected. Press Ctrl+C to copy it.',
      ),
    );
    // nothing was copied, so it does not say it was
    expect(said('status')).not.toContain('Copied ✓');
    expect(screen.getByRole('button', {name: 'Copy'})).toBeInTheDocument();
  });

  test('the note is in a live region that was on the page before the click', async () => {
    const view = await withCommand();
    const copy = screen.getByRole('button', {name: 'Copy'});
    const status = within(copy.parentElement as HTMLElement).getByRole(
      'status',
    );
    expect(status).toBeEmptyDOMElement();
    withoutClipboard();

    await view.userEvent.click(copy);

    await waitFor(() =>
      expect(status).toHaveTextContent('Press Ctrl+C to copy it.'),
    );
    expect(within(copy.parentElement as HTMLElement).getByRole('status')).toBe(
      status,
    );
  });

  test('a clipboard that refuses ends the same way', async () => {
    const view = await withCommand();
    Object.defineProperty(navigator, 'clipboard', {
      value: {writeText: testing.fn().mockRejectedValue(new Error('denied'))},
      configurable: true,
    });

    await view.userEvent.click(screen.getByRole('button', {name: 'Copy'}));

    expect(window.getSelection()?.toString()).toEqual(ENROLL.command);
    await waitFor(() =>
      expect(said('status')).toContain(
        'The command is selected. Press Ctrl+C to copy it.',
      ),
    );
  });

  test('the old copy command is used when it works, with the command selected', async () => {
    const view = await withCommand();
    withoutClipboard();
    const selectedWhenCopied: string[] = [];
    Object.defineProperty(document, 'execCommand', {
      value: testing.fn((name: string) => {
        selectedWhenCopied.push(`${name}:${window.getSelection()?.toString()}`);
        return true;
      }),
      configurable: true,
    });

    await view.userEvent.click(screen.getByRole('button', {name: 'Copy'}));

    expect(selectedWhenCopied).toEqual([`copy:${ENROLL.command}`]);
    await waitFor(() => expect(said('status')).toContain('Copied ✓'));
    expect(said('status').join(' ')).not.toContain('Ctrl+C');
  });

  test('with the clipboard it copies, as before', async () => {
    const view = await withCommand();

    await view.userEvent.click(screen.getByRole('button', {name: 'Copy'}));

    await waitFor(() => expect(said('status')).toContain('Copied ✓'));
    expect(await navigator.clipboard.readText()).toEqual(ENROLL.command);
  });

  // What is put INTO a live region is announced; a note that is already there and
  // stays there is silent. A second click that ends the same way has to put the note
  // in again: the region is cleared when the copy starts.
  describe('a second click with the same result says the note again', () => {
    const noteLog = (status: HTMLElement) => {
      const log: string[] = [];
      const observer = new MutationObserver(records => {
        for (const record of records) {
          record.removedNodes.forEach(() => log.push('out'));
          record.addedNodes.forEach(() => log.push('in'));
        }
      });
      observer.observe(status, {childList: true, subtree: true});
      return {log, stop: () => observer.disconnect()};
    };

    test.each([
      [
        'the note about Ctrl+C (no clipboard, the old command does not copy)',
        'Press Ctrl+C to copy it.',
        withoutClipboard,
      ],
      [
        'the note that it was copied (the old command copies)',
        'Copied ✓',
        () => {
          withoutClipboard();
          Object.defineProperty(document, 'execCommand', {
            value: testing.fn(() => true),
            configurable: true,
          });
        },
      ],
      ['the note that it was copied (the clipboard)', 'Copied ✓', () => {}],
    ])('%s', async (_label, text, setUp) => {
      const view = await withCommand();
      setUp();
      const copy = screen.getByRole('button', {name: 'Copy'});
      const status = within(copy.parentElement as HTMLElement).getByRole(
        'status',
      );
      const {log, stop} = noteLog(status);

      try {
        await view.userEvent.click(copy);
        await waitFor(() => expect(status).toHaveTextContent(text));
        expect(log).toEqual(['in']);

        // the same click again: the same note, but out and in again
        await view.userEvent.click(copy);
        await waitFor(() => expect(log).toEqual(['in', 'out', 'in']));
        expect(status).toHaveTextContent(text);
      } finally {
        stop();
      }
    });
  });
});

describe('AI Providers', () => {
  test('sets the title of the page', async () => {
    serveProviders(FREE_ONLY, () => json(200, {}));
    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    expect(document.title).toEqual('Suricatoos - AI Providers');
    await screen.findByRole('group', {name: 'OpenRouter'});
    expect(document.title).toEqual('Suricatoos - AI Providers');
  });

  test('a preset that the server refuses with a 400 shows what the server explains', async () => {
    serveProviders(FREE_ONLY, () =>
      json(400, {error: 'api_key has the wrong format for this provider'}),
    );
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<AiProvidersPage />);
    const group = await screen.findByRole('group', {name: 'UnoRouter'});

    await userEvent.click(within(group).getByRole('button', {name: 'Save'}));

    await waitFor(() =>
      expect(said('alert', group)).toEqual([
        'api_key has the wrong format for this provider',
      ]),
    );
  });

  test('the generic form shows what the server explains about a 400, too', async () => {
    serveProviders(OPEN, () =>
      json(400, {error: 'base_url must be an https URL'}),
    );
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(<AiProvidersPage />);
    await screen.findByText('Add provider');

    await userEvent.click(screen.getByRole('button', {name: 'Save'}));

    await waitFor(() =>
      expect(said('alert')).toEqual(['base_url must be an https URL']),
    );
  });
});

describe('the colors of the screens', () => {
  describe('Endpoint Agents', () => {
    test('white text on every status pill reads (4.5:1)', async () => {
      serve({'/agents/data.json': () => json(200, AGENTS)});
      const {render} = rendererWith({gmp: createGmp()});
      render(<EndpointAgentsPage />);

      for (const label of ['Online', 'Offline', 'Unknown']) {
        const pill = await screen.findByText(label);
        const style = getComputedStyle(pill);
        expect(style.color, label).toEqual('rgb(255, 255, 255)');
        expect(
          ratio(style.color, style.backgroundColor),
          label,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });

    test('the secondary lines of the table take the dimmed color of the theme', async () => {
      serve({'/agents/data.json': () => json(200, AGENTS)});
      const {render} = rendererWith({gmp: createGmp()});
      render(<EndpointAgentsPage />);

      for (const text of [
        'Agent srv-web-01',
        /^check-in /,
        /critical · \d+ high/,
        /report\(s\)/,
      ]) {
        const [line] = await screen.findAllByText(text);
        expect(line.getAttribute('style'), String(text)).toContain(
          'var(--sur-text-dim',
        );
      }
    });
  });

  describe('Activate Agent', () => {
    afterEach(() => {
      window.getSelection()?.removeAllRanges();
    });

    test('the box of the command takes its colors from the theme, so it reads in both schemes', async () => {
      await withCommand();

      const style =
        screen.getByText(ENROLL.command).getAttribute('style') ?? '';
      expect(style).toContain('background: var(--sur-surface-2');
      expect(style).toMatch(/[^-]color: var\(--sur-text,/);
      // no light color fixed in the box (it took the color of the page, light in
      // the dark scheme, over a fixed light background)
      expect(style).not.toMatch(/#f6f8fa/i);
    });

    test('the secondary text, the warning and the select take their colors from the theme', async () => {
      const view = await withCommand();

      const note = screen.getByText(/Deployment token/);
      expect(note.getAttribute('style')).toContain('var(--sur-text-dim');
      const warning = screen.getByText(/Do not run as SYSTEM/);
      expect(warning.getAttribute('style')).toContain('var(--sur-text');
      expect(view.select.getAttribute('style')).toContain(
        'var(--sur-control-border',
      );
    });
  });

  describe('AI Providers', () => {
    test('the notice of a saved preset and the one of a failure take the colors of the theme', async () => {
      let answer = 200;
      serveProviders(FREE_ONLY, () =>
        answer === 200
          ? json(200, {provider: PROVIDERS[1]})
          : json(422, {error: 'acknowledgement required'}),
      );
      const {render} = rendererWith({gmp: createGmp()});
      const {userEvent} = render(<AiProvidersPage />);
      const group = await screen.findByRole('group', {name: 'UnoRouter'});
      const save = within(group).getByRole('button', {name: 'Save'});

      await userEvent.click(save);
      const saved = await screen.findByText('Provider saved.');
      // the success is the accent as text, not the Mantine green (3.2:1 on the page)
      expect(saved.getAttribute('style')).toContain(
        'color: var(--sur-accent-text)',
      );

      answer = 422;
      await userEvent.click(save);
      const failed = await screen.findByText('acknowledgement required');
      expect(failed.getAttribute('style')).toContain(
        'color: var(--sur-danger-text)',
      );
    });
  });

  describe('Feed update', () => {
    test('the "Saved" of the schedule takes the accent as text, not the Mantine green', async () => {
      const STATUS = {
        state: 'idle',
        last_run: '2026-10-11 10:00:00',
        last_result: 'success',
        updated: ['nvt'],
        schedule: {
          enabled: true,
          frequency: 'weekly',
          weekday: 2,
          time: '03:00',
        },
      };
      serve({
        '/feed-sync/status': () => json(200, STATUS),
        '/feed-sync/schedule': () => json(200, STATUS.schedule),
      });
      const {render} = rendererWith({gmp: createGmp()});
      const {userEvent} = render(<FeedUpdateSection />);
      await screen.findByLabelText('Time');

      await userEvent.click(
        screen.getByRole('button', {name: 'Save schedule'}),
      );

      const saved = await screen.findByText('Saved');
      expect(saved.getAttribute('style')).toContain(
        'color: var(--sur-accent-text)',
      );
    });
  });

  describe('shared components', () => {
    test('the error box (login, error pages) takes its colors from the theme, so its text reads in both schemes', () => {
      const {render} = rendererWith({gmp: createGmp()});
      render(<ErrorContainer data-testid="box">boom</ErrorContainer>);
      const css = cssOf(screen.getByTestId('box'));
      expect(css).toMatch(/background-color:\s*var\(--sur-danger-bg/);
      expect(css).toMatch(/border:[^;]*var\(--sur-danger-border/);
      // the text color is the theme's too (it took the one of the page, light in
      // the dark scheme, over a light red box)
      expect(css).toMatch(/(^|[;\s])color:\s*var\(--sur-danger-text/);
    });

    test('the warning of the login about the connection takes the color of the errors of the theme', () => {
      const {render} = rendererWith({gmp: createGmp()});
      render(
        <LoginForm
          showProtocolInsecure
          onGuestLoginClick={() => {}}
          onSubmit={() => {}}
        />,
      );
      const warning = screen.getByText('Warning: Connection unencrypted');
      expect(cssOf(warning)).toMatch(
        /(^|[;\s])color:\s*var\(--sur-danger-text/,
      );
    });

    test('the box of the error details asks for the surface of the theme, with the white of the upstream as the reserve and no !important', async () => {
      const {render} = rendererWith({gmp: createGmp()});
      const {userEvent} = render(
        <ErrorPanel error={new Error('boom')} message="Failed" />,
      );
      await userEvent.click(screen.getByTestId('errorpanel-toggle'));
      // the box: the closest ancestor of the heading with the max-height of the
      // upstream
      let box = screen.getByTestId('errorpanel-heading').parentElement;
      while (box !== null && !/max-height:\s*200px/.test(cssOf(box))) {
        box = box.parentElement;
      }
      expect(box).not.toBeNull();
      // the declaration ends after the var(), with no !important: a rule of the
      // theme can still change the box
      expect(cssOf(box as HTMLElement)).toMatch(
        /background-color:\s*var\(--sur-surface,\s*#fff\)\s*;/,
      );
    });
  });
});

describe('the login: the link to the page About, and no footer', () => {
  test('the card has the link About, a plain link to /about, after Sign in in the order of tabulation', async () => {
    const {render} = rendererWith({gmp: createGmp()});
    const {userEvent} = render(
      <LoginForm onGuestLoginClick={() => {}} onSubmit={() => {}} />,
    );
    const link = screen.getByRole('link', {
      name: 'About, license and source code',
    });
    expect(link).toHaveAttribute('href', '/about');
    expect(link.closest('[data-suricatoos-login]')).not.toBeNull();
    screen.getByRole('button', {name: 'Sign in'}).focus();
    await userEvent.tab();
    expect(link).toHaveFocus();
  });

  test('the login page has the attribute of the login and no footer', () => {
    const gmp = {
      ...createGmp(),
      settings: {},
      user: {currentSettings: () => Promise.reject(new Error('x'))},
    };
    const {render} = rendererWith({gmp, router: true});
    render(<LoginPage />);
    expect(document.querySelector('[data-suricatoos-login]')).not.toBeNull();
    expect(screen.queryByRole('contentinfo')).toBeNull();
    expect(screen.queryByText(/Copyright/)).toBeNull();
  });
});

describe('the information panel', () => {
  // The InfoPanel of the upstream has fixed colors in classes of
  // styled-components: the theme paints it in the dark scheme by the marks of
  // the fork (§6.1 and §6.2 of the design). The cascade is measured with the
  // rules of the theme followed by the CSS that styled-components wrote in the
  // document, which comes after the theme in the browser.
  const theme = cssRules(
    fs.readFileSync(
      path.join(process.cwd(), 'public/suricatoos-theme.css'),
      'utf8',
    ),
  );
  const styledRules = () =>
    cssRules(
      [...document.head.querySelectorAll('style')]
        .map(style => style.textContent ?? '')
        .join('\n'),
    );
  const cascade = (element: Element, prop: string, hover = false) =>
    winningValue([...theme, ...styledRules()], element, prop, {hover});

  // The dark scheme on the root while `measure` runs. The provider of the tests
  // writes its scheme (light) on the root when it mounts: the dark one goes on
  // after the render.
  const inDarkScheme = (measure: () => void) => {
    const root = document.documentElement;
    const before = root.getAttribute('data-mantine-color-scheme');
    root.setAttribute('data-mantine-color-scheme', 'dark');
    try {
      measure();
    } finally {
      if (before === null) {
        root.removeAttribute('data-mantine-color-scheme');
      } else {
        root.setAttribute('data-mantine-color-scheme', before);
      }
    }
  };

  // The information panel as drawn, found by what exists before the marks.
  const renderInfoPanel = () => {
    const {render} = rendererWith({});
    const {container} = render(
      <InfoPanel footer="Footer" heading="Heading">
        Body
      </InfoPanel>,
    );
    const heading = within(container).getByTestId('infopanel-heading');
    return {
      heading,
      panel: heading.parentElement as HTMLElement,
      footer: within(container).getByText('Footer'),
    };
  };

  // The error notice of the feed as drawn: the only panel with the X, and the
  // only one that turns into an error panel.
  const renderErrorNotice = async () => {
    const gmp = {
      feedstatus: {
        checkFeedSync: () => Promise.resolve({isSyncing: false, error: null}),
      },
    };
    const {render, store} = rendererWith({store: true, gmp});
    const {container} = render(<FeedSyncNotification />);
    await wait();
    store.dispatch(setError('Failed'));
    await wait();
    const heading = within(container).getByTestId('infopanel-heading');
    return {
      heading,
      panel: heading.parentElement as HTMLElement,
      close: within(container).getByTestId('panel-close-button'),
    };
  };

  test('the InfoPanel marks the panel and its heading and footer', () => {
    const {heading, panel, footer} = renderInfoPanel();
    expect(panel).toHaveAttribute('data-sur-painel-info', '');
    expect(heading).toHaveAttribute('data-sur-painel-info-cabecalho', '');
    expect(footer).toHaveAttribute('data-sur-painel-info-rodape', '');
  });

  test('an error panel carries the value aviso', () => {
    const {render} = rendererWith({});
    render(<InfoPanel isWarning heading="Heading" />);
    expect(
      screen.getByTestId('infopanel-heading').parentElement,
    ).toHaveAttribute('data-sur-painel-info', 'aviso');
  });

  test('the mark of the panel wins over the props of the caller', () => {
    // the mark goes after the props of the caller: the instructions of the agent
    // give the panel a data-testid of their own
    const {render} = rendererWith({});
    render(
      <InfoPanel
        data-sur-painel-info="x"
        data-testid="agent-sensor-warning"
        heading="Heading"
      />,
    );
    expect(screen.getByTestId('agent-sensor-warning')).toHaveAttribute(
      'data-sur-painel-info',
      '',
    );
  });

  test('in the dark scheme, the information panel as drawn takes the surface, the text of the page and a blue border', () => {
    const {heading, panel, footer} = renderInfoPanel();
    inDarkScheme(() => {
      expect(cascade(panel, 'background-color')).toBe('var(--sur-surface)');
      expect(cascade(panel, 'color')).toBe('var(--sur-text)');
      expect(cascade(panel, 'border-color')).toBe('var(--sur-accent-line)');
      expect(cascade(heading, 'background-color')).toBe(
        'var(--sur-accent-soft)',
      );
      expect(cascade(footer, 'background-color')).toBe(
        'var(--sur-accent-soft)',
      );
      expect(cascade(footer, 'border-bottom-color')).toBe(
        'var(--sur-accent-line)',
      );
    });
  });

  test('in the dark scheme, the error notice of the feed as drawn takes the colors of danger, and its X the color of the icons', async () => {
    const {heading, panel, close} = await renderErrorNotice();
    inDarkScheme(() => {
      expect(cascade(panel, 'border-color')).toBe('var(--sur-danger-border)');
      expect(cascade(heading, 'background-color')).toBe('var(--sur-danger-bg)');
      expect(cascade(close, 'color')).toBe('var(--sur-text-dim)');
      expect(cascade(close, 'background')).toBe('transparent');
      // under the mouse, the rule of the section 7 gives the accent and its fill
      expect(cascade(close, 'color', true)).toBe('var(--sur-accent-text)');
      expect(cascade(close, 'background', true)).toBe('var(--sur-accent-soft)');
    });
    // Mantine gives the color of the X only as variables in its style (--ai-bg,
    // --ai-color), which its class reads: a background or a color written in
    // the style would win over any rule without !important
    for (const prop of ['background', 'background-color', 'color']) {
      expect(close.style.getPropertyValue(prop), prop).toBe('');
    }
  });

  const greater = ([a1, b1, c1]: number[], [a2, b2, c2]: number[]) =>
    a1 !== a2 ? a1 > a2 : b1 !== b2 ? b1 > b2 : c1 > c2;

  test('the rules of the panel start with the dark scheme and beat a class of the upstream', () => {
    // every declaration of the section 21, also the borders: the upstream writes
    // them as shorthands (border, border-bottom), which the measured cascade
    // does not set against the longhands of the theme
    const rules = theme.filter(rule =>
      rule.selector.includes('data-sur-painel-info'),
    );
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      for (const item of selectorItems(rule.selector)) {
        expect(
          item.startsWith("[data-mantine-color-scheme='dark'] "),
          item,
        ).toBe(true);
        expect(greater(specificity(item), [0, 1, 0]), item).toBe(true);
      }
    }
  });

  test('the rule of the X beats the classes of Mantine', () => {
    // the CSS of Mantine is not in the document of the tests: the proof for the
    // X is the specificity, against the (0,2,0) of the :active of the
    // ActionIcon of Mantine; under the mouse, the rule of the section 7, with
    // !important, decides
    const rules = theme.filter(
      rule =>
        rule.selector.includes('data-sur-painel-info-cabecalho') &&
        rule.selector.includes('.mantine-ActionIcon-root'),
    );
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      for (const item of selectorItems(rule.selector)) {
        expect(greater(specificity(item), [0, 2, 0]), item).toBe(true);
      }
    }
  });

  // guard: passes before and after the change
  test('in the light scheme, the panels as drawn get nothing from the theme', async () => {
    // only the rules of the theme: with the CSS of the upstream, the colors of
    // the upstream would win, and they stay in the light scheme; a rule without
    // the scheme would show here
    const info = renderInfoPanel();
    const notice = await renderErrorNotice();
    const fromTheme = (element: Element, prop: string) =>
      winningValue(theme, element, prop, {hover: false});
    for (const {heading, panel} of [info, notice]) {
      expect(fromTheme(panel, 'background-color')).toBeUndefined();
      expect(fromTheme(panel, 'border-color')).toBeUndefined();
      expect(fromTheme(heading, 'background-color')).toBeUndefined();
    }
    expect(fromTheme(info.footer, 'background-color')).toBeUndefined();
    expect(fromTheme(notice.close, 'color')).toBeUndefined();
    // the measured cascade sees the CSS of the upstream: without it, the tests
    // of the dark scheme would set the theme against nothing
    expect(cascade(info.panel, 'background-color')).toBe(
      'var(--gsa-surface, #fff)',
    );
  });
});
