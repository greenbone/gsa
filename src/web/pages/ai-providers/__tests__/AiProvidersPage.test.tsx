/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/// <reference types="node" />

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  testing,
} from '@gsa/testing';
import {rendererWith, screen, within} from 'web/testing';
import i18next from 'i18next';
import fs from 'node:fs';
import path from 'node:path';
import {createSession} from 'gmp/testing';
import AiProvidersPage from 'web/pages/ai-providers/AiProvidersPage';

const fetchMock = testing.fn<typeof fetch>();

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
  });

const serve = (policy: unknown, providers: unknown[]) => {
  fetchMock.mockImplementation(async input => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/ai-providers/api/policy') {
      return json(200, policy);
    }
    if (url.pathname === '/ai-providers/api/providers') {
      return json(200, {providers});
    }
    return json(404, {error: `no route for ${url.pathname}`});
  });
};

const OPEN = {free_models_only: false, presets: []};

const createGmp = () => ({
  settings: {},
  session: createSession({token: 'tok', timezone: 'UTC', username: 'ana'}),
  doLogout: testing.fn().mockResolvedValue(undefined),
});

const usePtBr = async () => {
  const catalog = JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), 'public/locales/gsa-pt_BR.json'),
      'utf8',
    ),
  );
  i18next.addResourceBundle('pt_BR', 'gsa', catalog, true, true);
  await i18next.changeLanguage('pt_BR');
};

const provider = (overrides: Record<string, unknown> = {}) => ({
  id: 'openrouter',
  name: 'OpenRouter',
  kind: 'openrouter',
  base_url: 'https://openrouter.ai/api/v1',
  model: 'x/free-model:free',
  eu_region: false,
  zdr: false,
  enabled: false,
  has_key: false,
  ...overrides,
});

beforeEach(() => {
  fetchMock.mockReset();
  testing.stubGlobal('fetch', fetchMock);
});

afterEach(async () => {
  testing.unstubAllGlobals();
  await i18next.changeLanguage('en');
  i18next.removeResourceBundle('pt_BR', 'gsa');
});

describe('AiProvidersPage preset cards in free-models mode', () => {
  const FREE = {free_models_only: true, presets: ['openrouter', 'unorouter']};

  test('each preset shows its saved status and next step', async () => {
    serve(FREE, [
      provider({has_key: false, data_policy_ack: true}),
      provider({
        id: 'unorouter',
        name: 'UnoRouter',
        kind: 'unorouter',
        enabled: false,
        has_key: true,
        key_last4: '1234',
        data_policy_ack: true,
      }),
      // Read-only in this mode: it does not count in the summary.
      provider({
        id: 'legacy',
        name: 'Legacy',
        kind: 'openai_compatible',
        enabled: true,
        has_key: true,
        key_last4: '5678',
      }),
    ]);

    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    expect(
      await screen.findByText('0 of 2 providers enabled'),
    ).toBeInTheDocument();
    expect(screen.getByText('1 with API key')).toBeInTheDocument();

    const openRouter = within(
      await screen.findByRole('group', {name: 'OpenRouter'}),
    );
    expect(
      openRouter.getByText('Disabled, API key missing'),
    ).toBeInTheDocument();
    expect(
      openRouter.getByText(
        'Add an API key and enable this provider to use it.',
      ),
    ).toBeInTheDocument();

    const unoRouter = within(
      await screen.findByRole('group', {name: 'UnoRouter'}),
    );
    expect(unoRouter.getByText('Disabled, key configured')).toBeInTheDocument();
    expect(
      unoRouter.getByText('Enable this provider to use it.'),
    ).toBeInTheDocument();
  });

  test('a ready preset has no next step and an enabled one without key warns', async () => {
    serve(FREE, [
      provider({enabled: true, has_key: true, key_last4: 'abcd'}),
      provider({
        id: 'unorouter',
        name: 'UnoRouter',
        kind: 'unorouter',
        enabled: true,
        has_key: false,
      }),
    ]);

    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    const openRouter = within(
      await screen.findByRole('group', {name: 'OpenRouter'}),
    );
    expect(openRouter.getByText('Ready to use')).toBeInTheDocument();
    expect(
      openRouter.queryByText(
        'Add an API key and enable this provider to use it.',
      ),
    ).toBeNull();
    expect(
      openRouter.queryByText('Enable this provider to use it.'),
    ).toBeNull();

    const unoRouter = within(
      await screen.findByRole('group', {name: 'UnoRouter'}),
    );
    expect(unoRouter.getByText('Enabled, API key missing')).toBeInTheDocument();
    expect(
      unoRouter.getByText('Add an API key to use this provider.'),
    ).toBeInTheDocument();
  });
});

describe('AiProvidersPage summary in pt-BR', () => {
  test('shows totals, per-provider status and next steps in Portuguese', async () => {
    await usePtBr();
    serve(OPEN, [
      provider({
        id: 'openrouter',
        name: 'OpenRouter',
        enabled: true,
        has_key: true,
        key_last4: 'abcd',
      }),
      provider({
        id: 'unorouter',
        name: 'UnoRouter',
        kind: 'unorouter',
        enabled: true,
        has_key: false,
      }),
      provider({
        id: 'legacy',
        name: 'Legacy',
        kind: 'openai_compatible',
        enabled: false,
        has_key: true,
        key_last4: '1234',
      }),
    ]);

    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    expect(
      await screen.findByText('2 de 3 provedores habilitados'),
    ).toBeInTheDocument();
    expect(screen.getByText('2 com chave de API')).toBeInTheDocument();
    expect(screen.getByText('Pronto para uso')).toBeInTheDocument();
    expect(
      screen.getByText('Habilitado, chave de API ausente'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Desabilitado, chave configurada'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Adicione uma chave de API para usar este provedor.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Habilite este provedor para usá-lo.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('note')).toBeNull();
  });

  test('warns in Portuguese when no provider has an API key', async () => {
    await usePtBr();
    serve(OPEN, [provider()]);

    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    expect(
      await screen.findByText('0 de 1 provedores habilitados'),
    ).toBeInTheDocument();
    expect(screen.getByText('0 com chave de API')).toBeInTheDocument();
    expect(
      screen.getByText('Desabilitado, chave de API ausente'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Adicione uma chave de API e habilite este provedor para usá-lo.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      'Nenhum provedor tem uma chave de API configurada. Adicione uma chave e habilite um provedor para que a Central de Comandos possa gerar planos de remediação.',
    );
  });

  test('warns in Portuguese when a configured provider is disabled', async () => {
    await usePtBr();
    serve(OPEN, [provider({enabled: false, has_key: true, key_last4: '1234'})]);

    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    expect(
      await screen.findByText('0 de 1 provedores habilitados'),
    ).toBeInTheDocument();
    expect(screen.getByText('1 com chave de API')).toBeInTheDocument();
    expect(
      screen.getByText('Desabilitado, chave configurada'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Habilite este provedor para usá-lo.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      'Nenhum provedor de IA está habilitado. Habilite um provedor configurado para que a Central de Comandos possa gerar planos de remediação.',
    );
  });

  test('shows the empty provider configuration with summary and guidance', async () => {
    await usePtBr();
    serve(OPEN, []);

    const {render} = rendererWith({gmp: createGmp()});
    render(<AiProvidersPage />);

    expect(
      await screen.findByText('Nenhum provedor configurado.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('0 de 0 provedores habilitados'),
    ).toBeInTheDocument();
    expect(screen.getByText('0 com chave de API')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      'Nenhum provedor tem uma chave de API configurada. Adicione uma chave e habilite um provedor para que a Central de Comandos possa gerar planos de remediação.',
    );
  });
});
