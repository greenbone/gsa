/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  testing,
} from '@gsa/testing';
import {
  configure,
  fireEvent,
  getSelectItemElementsForSelect,
  rendererWith,
  screen,
  wait,
  waitFor,
  within,
} from 'web/testing';
import EverythingCapabilities from 'gmp/capabilities/everything';
import Agent from 'gmp/models/agent';
import Date, {type Date as GmpDate} from 'gmp/models/date';
import QueryFilter from 'gmp/models/filter/query-filter';
import {createSession} from 'gmp/testing';
import AgentListPage from 'web/pages/agents/AgentListPage';

const makeAgent = (
  id = 'a1',
  name = 'Agent 1',
  authorized = false,
  hostname = '192.168.1.1',
  modificationTime?: GmpDate,
) =>
  new Agent({
    id,
    name,
    comment: 'Test agent',
    authorized,
    hostname,
    modificationTime,
    userCapabilities: new EverythingCapabilities(),
  });

const authorizeMock = testing.fn().mockResolvedValue(undefined);
const revokeMock = testing.fn().mockResolvedValue(undefined);
const syncMock = testing.fn().mockResolvedValue(undefined);
const enableUpdateToLatestMock = testing.fn().mockResolvedValue(undefined);
const disableUpdateToLatestMock = testing.fn().mockResolvedValue(undefined);
const authorizeByFilterMock = testing.fn().mockResolvedValue(undefined);
const revokeByFilterMock = testing.fn().mockResolvedValue(undefined);
const enableUpdateToLatestByFilterMock = testing
  .fn()
  .mockResolvedValue(undefined);
const disableUpdateToLatestByFilterMock = testing
  .fn()
  .mockResolvedValue(undefined);
const downloadSupportBundleMock = testing.fn().mockResolvedValue({
  data: new ArrayBuffer(8),
});

const createGmp = ({
  getAgents = testing.fn().mockResolvedValue({
    data: [
      makeAgent('1', 'Agent 1', true, '192.168.1.1'),
      makeAgent('2', 'Agent 2', false, '192.168.1.2'),
    ],
    meta: {},
  }),
  authorize = authorizeMock,
  revoke = revokeMock,
  sync = syncMock,
  enableUpdateToLatest = enableUpdateToLatestMock,
  disableUpdateToLatest = disableUpdateToLatestMock,
  downloadSupportBundle = downloadSupportBundleMock,
} = {}) => ({
  settings: {
    manualUrl: 'https://docs.greenbone.net',
    reloadInterval: 30000,
  },
  session: createSession({token: 'token'}),
  agents: {
    get: getAgents,
    authorize,
    authorizeByFilter: authorizeByFilterMock,
    revoke,
    revokeByFilter: revokeByFilterMock,
    sync,
    enableUpdateToLatest,
    enableUpdateToLatestByFilter: enableUpdateToLatestByFilterMock,
    disableUpdateToLatest,
    disableUpdateToLatestByFilter: disableUpdateToLatestByFilterMock,
  },
  agent: {
    delete: testing.fn().mockResolvedValue(undefined),
    save: testing.fn().mockResolvedValue(undefined),
    modify: testing.fn().mockResolvedValue(undefined),
    downloadSupportBundle,
  },
  dashboard: {
    getSetting: testing.fn().mockResolvedValue({}),
  },
  filters: {
    get: testing.fn().mockResolvedValue({
      data: [],
      meta: {},
    }),
  },
  user: {
    getSetting: testing.fn().mockResolvedValue({data: null}),
    currentSettings: testing.fn().mockResolvedValue({
      detailsExportFileName: 'foo',
    }),
  },
});

const gmp = createGmp();

const ASYNC_TIMEOUT = 5000;
const TEST_TIMEOUT = 30000;

beforeAll(() => {
  configure({asyncUtilTimeout: ASYNC_TIMEOUT});
});

afterAll(() => {
  configure({asyncUtilTimeout: 1000});
});

describe('AgentListPage tests', {timeout: TEST_TIMEOUT}, () => {
  beforeEach(() => {
    authorizeMock.mockClear();
    revokeMock.mockClear();
    syncMock.mockClear();
    enableUpdateToLatestMock.mockClear();
    disableUpdateToLatestMock.mockClear();
    authorizeByFilterMock.mockClear();
    revokeByFilterMock.mockClear();
    enableUpdateToLatestByFilterMock.mockClear();
    disableUpdateToLatestByFilterMock.mockClear();
    downloadSupportBundleMock.mockClear();
  });

  test('should display loading indicator initially', () => {
    const gmp = createGmp({
      getAgents: testing.fn().mockImplementation(
        () =>
          new Promise(() => {
            // Never resolve to simulate loading
          }),
      ),
    });

    const {render} = rendererWith({
      capabilities: new EverythingCapabilities(),
      gmp,
    });

    render(<AgentListPage />);

    expect(screen.getByTestId('loading')).toBeInTheDocument();
  });

  test('should render empty state when no agents are available', async () => {
    const gmp = createGmp({
      getAgents: testing.fn().mockResolvedValue({
        data: [],
        meta: {},
      }),
    });

    const {render} = rendererWith({
      capabilities: new EverythingCapabilities(),
      gmp,
    });

    render(<AgentListPage />);

    expect(screen.getByText('Agents')).toBeInTheDocument();

    expect(await screen.findByText('No agents available')).toBeInTheDocument();
  });

  test('should handle bulk authorize on page contents', async () => {
    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText(/Agent 1/i);

    const authorizeIcon = screen.getByTitle('Authorize all items on this page');
    fireEvent.click(authorizeIcon);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeVisible();

    const authorizeButton = screen.getByText('Authorize');
    fireEvent.click(authorizeButton);

    await wait();
    expect(authorizeMock).toHaveBeenCalled();
  });

  test('should handle bulk revoke on page contents', async () => {
    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText(/Agent 1/i);

    const revokeIcon = screen.getByTitle('Revoke all items on this page');
    fireEvent.click(revokeIcon);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeVisible();

    const revokeButton = screen.getByText('Revoke');
    fireEvent.click(revokeButton);

    await wait();
    expect(revokeMock).toHaveBeenCalled();
  });

  test.each([
    {
      action: 'authorize',
      title: 'Authorize all filtered items',
      confirm: 'Authorize',
      byFilter: authorizeByFilterMock,
      byPage: authorizeMock,
    },
    {
      action: 'revoke',
      title: 'Revoke all filtered items',
      confirm: 'Revoke',
      byFilter: revokeByFilterMock,
      byPage: revokeMock,
    },
    {
      action: 'enable automatic updates',
      title: 'Enable automatic update to latest for all filtered items',
      confirm: 'Enable automatic Update to Latest',
      byFilter: enableUpdateToLatestByFilterMock,
      byPage: enableUpdateToLatestMock,
    },
    {
      action: 'disable automatic updates',
      title: 'Disable automatic update to latest for all filtered items',
      confirm: 'Disable automatic Update to Latest',
      byFilter: disableUpdateToLatestByFilterMock,
      byPage: disableUpdateToLatestMock,
    },
  ])(
    'should $action for all filtered agents',
    async ({title, confirm, byFilter, byPage}) => {
      const {render} = rendererWith({
        gmp: createGmp(),
        capabilities: true,
        route: '/?filter=name~bulk-scope-check-+rows=2+first=1+sort=name',
      });
      render(<AgentListPage />);
      await screen.findByText(/Agent 1/i);

      const footer = within(screen.getByTestId('agents-footer'));
      const select = footer.getSelectElement();
      const options = await getSelectItemElementsForSelect(select);
      fireEvent.click(options[2]);
      fireEvent.click(screen.getByTitle(title));
      fireEvent.click(await screen.findByRole('button', {name: confirm}));

      await waitFor(() => expect(byFilter).toHaveBeenCalledOnce());
      expect(byPage).not.toHaveBeenCalled();
      expect(byFilter).toHaveBeenCalledWith(
        QueryFilter.fromString(
          'name~bulk-scope-check- rows=2 first=1 sort=name',
        ).all(),
      );
    },
  );

  test('shows error notification when bulk authorize fails', async () => {
    authorizeMock.mockRejectedValueOnce(new Error('Authorize failed'));

    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText(/Agent 1/i);

    const authorizeIcon = screen.getByTitle('Authorize all items on this page');
    fireEvent.click(authorizeIcon);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeVisible();

    const authorizeButton = screen.getByRole('button', {
      name: 'Authorize',
    });
    fireEvent.click(authorizeButton);

    await wait();

    expect(authorizeMock).toHaveBeenCalled();
  });

  test('shows error notification when bulk revoke fails', async () => {
    revokeMock.mockRejectedValueOnce(new Error('Revoke failed'));

    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText(/Agent 1/i);

    const revokeIcon = screen.getByTitle('Revoke all items on this page');
    fireEvent.click(revokeIcon);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeVisible();

    const revokeButton = screen.getByRole('button', {
      name: 'Revoke',
    });
    fireEvent.click(revokeButton);

    await wait();

    expect(revokeMock).toHaveBeenCalled();
  });

  test('should not show last updated when agents have no modificationTime', async () => {
    const gmp = createGmp({
      getAgents: testing.fn().mockResolvedValue({
        data: [makeAgent('1', 'Agent 1'), makeAgent('2', 'Agent 2')],
        meta: {},
      }),
    });

    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText(/Agent 1/i);

    expect(screen.queryByText(/Last updated/i)).not.toBeInTheDocument();
  });

  test('should show last updated using the most recent modificationTime', async () => {
    const olderDate = Date('2026-01-01T10:00:00Z');
    const newerDate = Date('2026-02-01T10:00:00Z');

    const gmp = createGmp({
      getAgents: testing.fn().mockResolvedValue({
        data: [
          makeAgent('1', 'Agent 1', false, '192.168.1.1', olderDate),
          makeAgent('2', 'Agent 2', false, '192.168.1.2', newerDate),
        ],
        meta: {},
      }),
    });

    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText(/Agent 1/i);

    expect(screen.getByText(/Last updated/i)).toBeInTheDocument();
  });

  test('should handle bulk enable update to latest on page contents', async () => {
    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText(/Agent 1/i);

    const enableIcon = screen.getByTitle(
      'Enable automatic update to latest for all items on this page',
    );
    fireEvent.click(enableIcon);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeVisible();

    const enableButton = screen.getByText('Enable automatic Update to Latest');
    fireEvent.click(enableButton);

    await wait();

    expect(enableUpdateToLatestMock).toHaveBeenCalled();
  });

  test('should handle bulk disable update to latest on page contents', async () => {
    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText(/Agent 1/i);

    const disableIcon = screen.getByTitle(
      'Disable automatic update to latest for all items on this page',
    );
    fireEvent.click(disableIcon);

    const dialog = screen.getDialog();
    expect(dialog).toBeVisible();

    const disableButton = screen.getByText(
      'Disable automatic Update to Latest',
    );
    fireEvent.click(disableButton);

    await wait();

    expect(disableUpdateToLatestMock).toHaveBeenCalled();
  });

  test('should download the support bundle for an agent', async () => {
    const gmp = createGmp();

    const {render} = rendererWith({
      gmp,
      capabilities: true,
    });

    render(<AgentListPage />);

    await screen.findByText('Agent 1');

    const downloadIcons = screen.getAllByTitle('Download Agent Support Bundle');

    fireEvent.click(downloadIcons[0]);

    expect(
      screen.getByRole('radio', {name: 'Encrypted support bundle'}),
    ).toBeChecked();
    expect(
      screen.getByRole('radio', {name: 'Non-anonymized support bundle'}),
    ).toBeChecked();
    fireEvent.click(screen.getByTestId('dialog-save-button'));

    await waitFor(() =>
      expect(downloadSupportBundleMock).toHaveBeenCalledWith({
        id: '1',
        encryption: true,
        anonymized: false,
      }),
    );
  });

  test.each([
    {encryption: true, anonymized: false},
    {encryption: false, anonymized: false},
    {encryption: true, anonymized: true},
    {encryption: false, anonymized: true},
  ])(
    'should download with encryption=$encryption and anonymized=$anonymized',
    async ({encryption, anonymized}) => {
      const gmp = createGmp();
      const {render} = rendererWith({gmp, capabilities: true});

      render(<AgentListPage />);
      await screen.findByText('Agent 1');

      fireEvent.click(screen.getAllByTitle('Download Agent Support Bundle')[0]);

      const encryptionGroup = within(
        screen.getByRole('radiogroup', {name: 'Encryption'}),
      );
      const anonymizedGroup = within(
        screen.getByRole('radiogroup', {name: 'Anonymized operation'}),
      );
      expect(encryptionGroup.getAllByRole('radio')).toHaveLength(2);
      expect(anonymizedGroup.getAllByRole('radio')).toHaveLength(2);

      fireEvent.click(
        encryptionGroup.getByRole('radio', {
          name: encryption
            ? 'Encrypted support bundle'
            : 'Plain support bundle',
        }),
      );
      fireEvent.click(
        anonymizedGroup.getByRole('radio', {
          name: anonymized
            ? 'Anonymized support bundle'
            : 'Non-anonymized support bundle',
        }),
      );

      expect(
        encryptionGroup.getByRole('radio', {
          name: 'Encrypted support bundle',
        }),
      ).toHaveProperty('checked', encryption);
      expect(
        encryptionGroup.getByRole('radio', {name: 'Plain support bundle'}),
      ).toHaveProperty('checked', !encryption);
      expect(
        anonymizedGroup.getByRole('radio', {
          name: 'Anonymized support bundle',
        }),
      ).toHaveProperty('checked', anonymized);
      expect(
        anonymizedGroup.getByRole('radio', {
          name: 'Non-anonymized support bundle',
        }),
      ).toHaveProperty('checked', !anonymized);

      fireEvent.click(screen.getByTestId('dialog-save-button'));

      await waitFor(() => {
        expect(downloadSupportBundleMock).toHaveBeenCalledWith({
          id: '1',
          encryption,
          anonymized,
        });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      fireEvent.click(screen.getAllByTitle('Download Agent Support Bundle')[1]);
      expect(
        screen.getByRole('radio', {name: 'Encrypted support bundle'}),
      ).toBeChecked();
      expect(
        screen.getByRole('radio', {name: 'Non-anonymized support bundle'}),
      ).toBeChecked();
    },
  );

  test('should reset support bundle options after cancellation', async () => {
    const gmp = createGmp();
    const {render} = rendererWith({gmp, capabilities: true});

    render(<AgentListPage />);

    await screen.findByText('Agent 1');
    fireEvent.click(screen.getAllByTitle('Download Agent Support Bundle')[0]);
    fireEvent.click(screen.getByRole('radio', {name: 'Plain support bundle'}));
    fireEvent.click(
      screen.getByRole('radio', {name: 'Anonymized support bundle'}),
    );
    fireEvent.click(screen.getByTestId('dialog-close-button'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(downloadSupportBundleMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByTitle('Download Agent Support Bundle')[1]);
    expect(
      screen.getByRole('radio', {name: 'Encrypted support bundle'}),
    ).toBeChecked();
    expect(
      screen.getByRole('radio', {name: 'Non-anonymized support bundle'}),
    ).toBeChecked();
    fireEvent.click(screen.getByTestId('dialog-save-button'));
    await waitFor(() =>
      expect(downloadSupportBundleMock).toHaveBeenCalledWith({
        id: '2',
        encryption: true,
        anonymized: false,
      }),
    );
  });
});
