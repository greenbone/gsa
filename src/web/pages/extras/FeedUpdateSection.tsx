/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React, {useCallback, useEffect, useId, useRef, useState} from 'react';
import {Button, Group, Loader, Select, Stack, Switch, Text} from '@mantine/core';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import {
  apiErrorMessage,
  apiRequest,
  type ApiRequestInit,
  usePolling,
} from 'web/utils/suricatoosApi';
import {formatApiDate} from 'web/utils/suricatoosDate';
import LiveRegion from 'web/utils/suricatoosLive';

const API = '/feed-sync';

// Prazo de cada chamada: o proxy_read_timeout da location /feed-sync/ do nginx.
const TIMEOUT = 120000;

interface Schedule {
  enabled: boolean;
  frequency: 'daily' | 'weekly';
  weekday: number;
  time: string;
}

interface Status {
  state?: string;
  last_run?: string | null;
  last_result?: string | null;
  updated?: string[];
  schedule?: Schedule;
}

// POST com corpo JSON (o /sync vai com o mesmo cabecalho e sem corpo).
const postJson = (body?: unknown): ApiRequestInit => ({
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: body !== undefined ? JSON.stringify(body) : undefined,
  timeout: TIMEOUT,
});

const DEFAULT_SCHEDULE: Schedule = {
  enabled: false,
  frequency: 'daily',
  weekday: 1,
  time: '02:00',
};

const FeedUpdateSection: React.FC = () => {
  const [_] = useTranslation();
  const gmp = useGmp();
  const token: string = gmp?.session?.token ?? '';
  const [status, setStatus] = useState<Status | null>(null);
  const [sch, setSch] = useState<Schedule>(DEFAULT_SCHEDULE);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  // ties the label to the time field
  const timeId = useId();
  // o agendamento eh carregado no form UMA vez; o polling depois so atualiza o
  // status do sync, sem clobberar o que o usuario esta editando (senao o toggle
  // "desabilita sozinho" quando o poll traz o estado antigo do servidor).
  const schLoadedRef = useRef(false);

  const loadStatus = useCallback(
    async (signal: AbortSignal) => {
      const s = await apiRequest<Status>(API + '/status', token, {
        signal,
        timeout: TIMEOUT,
      });
      setStatus(s);
      if (!schLoadedRef.current && s?.schedule) {
        schLoadedRef.current = true;
        setSch({...DEFAULT_SCHEDULE, ...s.schedule});
      }
    },
    [token],
  );

  // Status a cada 5 s, um pedido por vez e nada com a aba oculta. Para de vez
  // no 401 e tambem no 403: nenhum dos dois se resolve sozinho, e sem parar a
  // tela pedia /status a cada 5 s indefinidamente e enchia o log do nginx de
  // requisicao negada.
  const {
    error: erro,
    setError: setErro,
    refresh,
  } = usePolling(loadStatus, 5000, {stopOn: e => e.status === 403});

  // "Salvo" some em 2,5 s; o timer morre junto com a tela.
  useEffect(() => {
    if (!saved) {
      return undefined;
    }
    const t = setTimeout(() => setSaved(false), 2500);
    return () => clearTimeout(t);
  }, [saved]);

  const running = status?.state === 'running';
  const semPermissao = erro?.status === 403 || erro?.status === 401;

  const syncNow = async () => {
    setBusy(true);
    try {
      await apiRequest(API + '/sync', token, postJson());
      setErro(null);
      await refresh();
    } catch (e) {
      setErro(e);
    } finally {
      setBusy(false);
    }
  };

  const saveSchedule = async () => {
    setBusy(true);
    try {
      const r = await apiRequest<Schedule>(
        API + '/schedule',
        token,
        postJson(sch),
      );
      if (r && typeof r.enabled === 'boolean') {
        setSch({...DEFAULT_SCHEDULE, ...r});
      }
      setErro(null);
      setSaved(true);
    } catch (e) {
      setErro(e);
    } finally {
      setBusy(false);
    }
  };

  const weekdays = [
    {value: '1', label: _('Monday')},
    {value: '2', label: _('Tuesday')},
    {value: '3', label: _('Wednesday')},
    {value: '4', label: _('Thursday')},
    {value: '5', label: _('Friday')},
    {value: '6', label: _('Saturday')},
    {value: '7', label: _('Sunday')},
  ];

  // 401 e 403 dizem o que fazer nesta tela; o resto e' o texto comum das
  // paginas.
  const msgErro =
    erro === null
      ? ''
      : apiErrorMessage(_, erro, {
          sessionExpired: _(
            'Session expired. Sign in again to manage the feed.',
          ),
          forbidden: _(
            'No permission from this network. Feed management is restricted to the administration networks — connect to the VPN and reload.',
          ),
        });

  let detail = '';
  if (status?.last_result === 'success') {
    const n = status.updated ? status.updated.length : 0;
    detail =
      n > 0
        ? _('{{count}} feed(s) updated', {count: String(n)})
        : _('feeds already up to date');
  } else if (status?.last_result) {
    detail = _('error');
  }
  // Com erro de leitura, NAO afirmar "nunca": nunca e' um fato sobre o feed, e
  // aqui o que houve foi nao conseguir perguntar.
  // last_run vem sem fuso (o relogio do container do feed-updater): formatado
  // no idioma e no formato de data do usuario, sem conversao de fuso; o que
  // nao for data aparece como veio.
  const lastLine =
    erro !== null
      ? _('Status unavailable')
      : running
        ? _('Updating feeds...')
        : status?.last_run
          ? _('Last update: {{- time}} — {{- detail}}', {
              time: formatApiDate(status.last_run),
              detail,
            })
          : _('Last update: never');

  return (
    <div
      style={{
        margin: '4px 0 22px',
        padding: 20,
        border: '1px solid var(--sur-border, #e5e9f0)',
        borderRadius: 14,
        background: 'var(--sur-surface, #ffffff)',
        boxShadow: 'var(--sur-shadow, 0 6px 18px rgba(15,28,50,.06))',
        maxWidth: 620,
      }}
    >
      <Text
        component="h3"
        fw={700}
        mb="md"
        size="lg"
        style={{fontFamily: "'Space Grotesk', sans-serif"}}
      >
        {_('Feed update')}
      </Text>

      {msgErro !== '' && (
        <div
          role="alert"
          style={{
            margin: '0 0 16px',
            padding: '10px 14px',
            borderRadius: 10,
            border: '1px solid var(--sur-danger-border, #f0c2c2)',
            background: 'var(--sur-danger-bg, #fdf3f3)',
            color: 'var(--sur-danger-text, #8f2020)',
          }}
        >
          <Text size="sm">{msgErro}</Text>
        </div>
      )}

      <Group align="center" justify="space-between" wrap="nowrap">
        <div>
          <Text fw={600}>{_('Update feeds now')}</Text>
          <Text c="dimmed" size="sm">
            {lastLine}
          </Text>
        </div>
        <Button
          disabled={busy || running || semPermissao}
          leftSection={running ? <Loader aria-hidden size="xs" /> : undefined}
          onClick={syncNow}
        >
          {running ? _('Updating...') : _('Update now')}
        </Button>
      </Group>

      <div
        style={{
          marginTop: 18,
          paddingTop: 16,
          borderTop: '1px solid var(--sur-border, #e5e9f0)',
        }}
      >
        <Switch
          checked={sch.enabled}
          disabled={semPermissao}
          label={_('Enable automatic update')}
          onChange={e => setSch({...sch, enabled: e.currentTarget.checked})}
        />
        <Group align="flex-end" gap="md" mt="md" wrap="wrap">
          <Select
            allowDeselect={false}
            data={[
              {value: 'daily', label: _('Daily')},
              {value: 'weekly', label: _('Weekly')},
            ]}
            disabled={!sch.enabled || semPermissao}
            label={_('Frequency')}
            value={sch.frequency}
            w={150}
            onChange={v =>
              setSch({...sch, frequency: (v as 'daily' | 'weekly') || 'daily'})
            }
          />
          {sch.frequency === 'weekly' && (
            <Select
              allowDeselect={false}
              data={weekdays}
              disabled={!sch.enabled || semPermissao}
              label={_('Day of week')}
              value={String(sch.weekday)}
              w={160}
              onChange={v => setSch({...sch, weekday: Number(v) || 1})}
            />
          )}
          <div>
            <Text
              component="label"
              display="block"
              fw={500}
              htmlFor={timeId}
              mb={4}
              size="sm"
            >
              {_('Time')}
            </Text>
            <input
              disabled={!sch.enabled || semPermissao}
              id={timeId}
              style={{
                padding: '7px 10px',
                borderRadius: 9,
                border: '1px solid var(--sur-border, #e5e9f0)',
                background: 'var(--sur-surface, #fff)',
                color: 'var(--sur-text, #111a27)',
                fontFamily: 'inherit',
              }}
              type="time"
              value={sch.time}
              onChange={e => setSch({...sch, time: e.currentTarget.value})}
            />
          </div>
        </Group>
        <Group align="center" gap="sm" mt="lg">
          <Button
            disabled={busy || semPermissao}
            variant="filled"
            onClick={saveSchedule}
          >
            {_('Save schedule')}
          </Button>
          <LiveRegion role="status">
            {saved && (
              <Text c="var(--sur-accent-text)" size="sm">
                {_('Saved')}
              </Text>
            )}
          </LiveRegion>
        </Group>
      </div>
    </div>
  );
};

export default FeedUpdateSection;
