/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React, {useCallback, useEffect, useId, useRef, useState} from 'react';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  VisuallyHidden,
} from '@mantine/core';
import PageTitle from 'web/components/layout/PageTitle';
import useGmp from 'web/hooks/useGmp';
import useTranslation, {type TranslateFunc} from 'web/hooks/useTranslation';
import useUserTimezone from 'web/hooks/useUserTimezone';
import {
  apiErrorMessage,
  apiRequest,
  type ApiRequestInit,
  SuricatoosApiError,
} from 'web/utils/suricatoos-api';
import {formatApiDate} from 'web/utils/suricatoos-date';
import LiveRegion from 'web/utils/SuricatoosLive';

interface Provider {
  id: string;
  name: string;
  kind: string;
  base_url: string;
  model?: string;
  eu_region: boolean;
  zdr: boolean;
  enabled: boolean;
  has_key: boolean;
  key_last4?: string;
  data_policy_ack?: boolean;
  data_policy_ack_by?: string;
  data_policy_ack_at?: string;
}

interface Policy {
  free_models_only: boolean;
  presets: string[];
}

interface ModelInfo {
  id: string;
  context_length?: number;
  json_schema: boolean;
  json_schema_known: boolean;
}

interface Notice {
  text: string;
  error: boolean;
}

interface FormState {
  id: string;
  name: string;
  kind: string;
  base_url: string;
  model: string;
  eu_region: boolean;
  zdr: boolean;
  enabled: boolean;
  data_policy_ack: boolean;
  api_key: string;
}

interface PresetForm {
  model: string;
  apiKey: string;
  ack: boolean;
  enabled: boolean;
}

type ModelList =
  | {state: 'idle'}
  | {state: 'loading'}
  | {state: 'loaded'; models: ModelInfo[]}
  | {state: 'needs-key'}
  | {state: 'failed'; message: string};

interface NoticeTextProps {
  notice: Notice | null;
  // lets the page move the keyboard focus to the message of a success
  statusRef?: React.Ref<HTMLDivElement>;
}

interface AckCheckboxProps {
  checked: boolean;
  description?: string;
  onChange: (checked: boolean) => void;
}

interface ProviderSummaryProps {
  provider: Provider;
}

interface DeleteActionProps {
  name: string;
  busy: boolean;
  onConfirm: () => void;
}

interface PresetCardProps {
  provider: Provider;
  token: string;
  onSaved: (p: Provider) => void;
}

interface FreeModelsProps {
  presets: string[];
  providers: Provider[];
  token: string;
  deleting: ReadonlySet<string>;
  notice: Notice | null;
  noticeRef: React.Ref<HTMLDivElement>;
  onSaved: (p: Provider) => void;
  onDelete: (p: Provider) => void;
}

interface GenericProvidersProps {
  providers: Provider[];
  token: string;
  deleting: ReadonlySet<string>;
  notice: Notice | null;
  noticeRef: React.Ref<HTMLDivElement>;
  onNotice: (n: Notice | null) => void;
  onSaved: (p: Provider) => void;
  onDelete: (p: Provider) => void;
}

const API = '/ai-providers/api';

// Deadline of each call: the proxy_read_timeout of the nginx /ai-providers/api/
// location. The live model list has its own (the control-plane gives the
// provider 10 s) and must not be cut before nginx would answer.
const TIMEOUT = 60000;

// Where each router issues API keys. Static help text: nothing is fetched.
const KEY_PAGE: Record<string, string> = {
  openrouter: 'https://openrouter.ai/settings/keys',
  unorouter: 'https://unorouter.com/en/token',
};

// Kinds accepted while only free models are allowed (mirrors the control-plane).
const FREE_KINDS = ['openrouter', 'unorouter'];

// Who the server records when the request carries no identity. Today that is
// every request behind nginx (the gsad user is not passed on yet), so it is a
// marker, not a person: the page never shows it as a name.
const UNKNOWN_OPERATOR = 'operator';

// Base URLs preset for the named routers (mirrors the control-plane defaults).
// Only the generic form uses them: with free models only, the server stores the
// official endpoint of the kind and ignores any base_url sent.
const KIND_DEFAULT_URL: Record<string, string> = {
  openrouter: 'https://openrouter.ai/api/v1',
  unorouter: 'https://api.unorouter.com/v1',
};

const EMPTY: FormState = {
  id: '',
  name: '',
  kind: 'openrouter',
  base_url: '',
  model: '',
  eu_region: false,
  zdr: false,
  enabled: false,
  data_policy_ack: false,
  api_key: '',
};

// A control-plane older than the free-models rule has no /policy route and
// accepts any provider, so the generic form is the screen that matches it.
const LEGACY_POLICY: Policy = {free_models_only: false, presets: []};

// The shared client (web/utils/suricatoos-api) puts the session token on every
// call, so nginx can validate the gsad session by subrequest before proxying to
// the control-plane; it also types the errors, with the `error` text the
// control-plane sends for 400/409/422/502.
function pedir<T>(
  p: string,
  token: string,
  init?: ApiRequestInit,
): Promise<T | null> {
  return apiRequest<T>(API + p, token, {timeout: TIMEOUT, ...init});
}

// 401 and 403 say what to do on this page; the rest is the text shared by the
// Suricatoos pages.
const mensagemDeErro = (_: TranslateFunc, e: unknown): string =>
  apiErrorMessage(_, e, {
    sessionExpired: _('Session expired. Sign in again to manage AI providers.'),
    forbidden: _('No permission to manage AI providers.'),
  });

// Whether the component is still mounted: a save or delete that finishes after
// the operator left the page must not touch its state. (The request itself is
// not aborted: the server may already be applying it.)
const useMounted = () => {
  const mounted = useRef<boolean>(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
};

// One read in flight at a time: starting another one, or unmounting, aborts the
// previous request, so a late answer never overwrites newer state.
const useLatestRequest = () => {
  const controller = useRef<AbortController | null>(null);
  const abort = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
  }, []);
  const next = useCallback((): AbortSignal => {
    controller.current?.abort();
    controller.current = new AbortController();
    return controller.current.signal;
  }, []);
  useEffect(() => abort, [abort]);
  return {next, abort};
};

const readPolicy = (raw: Partial<Policy> | null): Policy => {
  const presets = raw?.presets;
  return {
    free_models_only: raw?.free_models_only === true,
    presets: Array.isArray(presets)
      ? presets.filter(id => typeof id === 'string')
      : [],
  };
};

const presetForm = (p: Provider): PresetForm => ({
  model: p.model ?? '',
  apiKey: '',
  ack: p.data_policy_ack === true,
  enabled: p.enabled,
});

// The saved (and the chosen) model stays selectable even when the live list
// does not bring it. Select also needs unique values.
const modelOptions = (
  models: ModelInfo[],
  keep: string[],
  structured: string,
): Array<{value: string; label: string}> => {
  const seen = new Set<string>();
  const options: Array<{value: string; label: string}> = [];
  const add = (value: string, label: string) => {
    if (value !== '' && !seen.has(value)) {
      seen.add(value);
      options.push({value, label});
    }
  };
  for (const id of keep) {
    if (!models.some(m => m.id === id)) {
      add(id, id);
    }
  }
  for (const m of models) {
    add(m.id, m.json_schema ? m.id + ' ' + structured : m.id);
  }
  return options;
};

// True when the keyboard focus is still where an action left it, so moving it
// takes nothing from the operator: on no element (the one that had it left the
// page, or was disabled) or inside `where` (the question that was answered). If
// it is anywhere else, the operator went on while the request ran: it stays.
const focusIsFree = (where?: Element | null): boolean => {
  const active = document.activeElement;
  return (
    active === null ||
    active === document.body ||
    (where?.contains(active) ?? false)
  );
};

// The result of a save or a delete shows up away from the button that was
// pressed: an error is read at once, a success in turn. The two live regions
// are on the page from the start and the text goes into the one that fits, so
// no node swaps its role between one attempt and the next.
const NoticeText = ({notice, statusRef}: NoticeTextProps) => (
  <>
    <LiveRegion
      ref={statusRef}
      role="status"
      tabIndex={statusRef ? -1 : undefined}
    >
      {notice !== null && !notice.error && (
        <Text c="var(--sur-accent-text)" size="sm">
          {notice.text}
        </Text>
      )}
    </LiveRegion>
    <LiveRegion role="alert">
      {notice !== null && notice.error && (
        <Text c="var(--sur-danger-text)" size="sm">
          {notice.text}
        </Text>
      )}
    </LiveRegion>
  </>
);

const AckCheckbox = ({checked, description, onChange}: AckCheckboxProps) => {
  const [_] = useTranslation();
  return (
    <Checkbox
      checked={checked}
      description={description}
      label={_(
        "Free models may log or use prompts for training. Suricatoos pseudonymizes the finding's host, agent, tenant and IP; the title and evidence are sent as they are and may contain account or host names.",
      )}
      onChange={e => onChange(e.currentTarget.checked)}
    />
  );
};

// Saved state of a provider: the badge, its color, and what the operator has to
// do next when it is not ready. The summary rows and the preset cards use the
// same feedback.
const providerStatus = (_: TranslateFunc, p: Provider) => {
  if (p.enabled && p.has_key) {
    return {
      color: 'green',
      hintColor: 'dimmed',
      label: _('Ready to use'),
      hint: null,
    };
  }
  if (p.enabled) {
    return {
      color: 'red',
      hintColor: 'red',
      label: _('Enabled, API key missing'),
      hint: _('Add an API key to use this provider.'),
    };
  }
  if (p.has_key) {
    return {
      color: 'gray',
      hintColor: 'dimmed',
      label: _('Disabled, key configured'),
      hint: _('Enable this provider to use it.'),
    };
  }
  return {
    color: 'gray',
    hintColor: 'dimmed',
    label: _('Disabled, API key missing'),
    hint: _('Add an API key and enable this provider to use it.'),
  };
};

const ProviderSummary = ({provider: p}: ProviderSummaryProps) => {
  const [_] = useTranslation();
  const status = providerStatus(_, p);
  return (
    <Stack gap={4}>
      <Group align="center" gap="xs" wrap="wrap">
        <Text fw={600}>
          {p.name}{' '}
          <Text span c="dimmed">
            ({p.kind})
          </Text>
        </Text>
        <Badge color={status.color} data-provider-status="" variant="light">
          {status.label}
        </Badge>
      </Group>
      <Text c="dimmed" size="xs">
        {p.base_url}
        {p.model ? ' · ' + p.model : ''}
        {' · '}
        {p.eu_region ? _('EU') : '-'}/{p.zdr ? 'ZDR' : '-'}
        {' · '}
        {p.has_key ? '····' + (p.key_last4 ?? '') : _('no key')}
      </Text>
      {status.hint !== null && (
        <Text c={status.hintColor} size="xs">
          {status.hint}
        </Text>
      )}
    </Stack>
  );
};

// Deleting asks first: the stored key goes with the provider and cannot be
// read back.
const DeleteAction = ({name, busy, onConfirm}: DeleteActionProps) => {
  const [_] = useTranslation();
  const [asking, setAsking] = useState<boolean>(false);
  const questionId = useId();
  const deleteButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const wasAsking = useRef<boolean>(false);
  const wasBusy = useRef<boolean>(false);

  // The button that was pressed leaves the page when the question shows up (and
  // the other way round), which would drop the keyboard focus on the page: it
  // goes to "Cancel", the safe answer, and back to "Delete" if the question is
  // dropped. Nothing is focused when the page opens.
  useEffect(() => {
    if (asking) {
      cancelButton.current?.focus();
    } else if (wasAsking.current) {
      deleteButton.current?.focus();
    }
    wasAsking.current = asking;
  }, [asking]);

  // While the delete runs the buttons are disabled, which takes the focus away.
  // If it fails the question stays open and the focus goes back to "Cancel" as
  // soon as the button is enabled again, unless the operator went on to
  // something else in the meantime. (If it works, the provider and this
  // component leave the page, and the page moves the focus.)
  useEffect(() => {
    if (wasBusy.current && !busy && focusIsFree(question.current)) {
      cancelButton.current?.focus();
    }
    wasBusy.current = busy;
  }, [busy]);

  if (!asking) {
    return (
      <Button
        ref={deleteButton}
        aria-label={_('Delete: {{- name}}', {name})}
        color="red"
        size="xs"
        variant="outline"
        onClick={() => setAsking(true)}
      >
        {_('Delete')}
      </Button>
    );
  }
  return (
    <Group
      ref={question}
      aria-labelledby={questionId}
      gap="xs"
      justify="flex-end"
      role="group"
    >
      <Text id={questionId} size="xs">
        {_('Delete the provider {{- name}}? This cannot be undone.', {name})}
      </Text>
      <Button color="red" loading={busy} size="xs" onClick={onConfirm}>
        {_('Delete')}
      </Button>
      <Button
        ref={cancelButton}
        disabled={busy}
        size="xs"
        variant="default"
        onClick={() => setAsking(false)}
      >
        {_('Cancel')}
      </Button>
    </Group>
  );
};

const PresetCard = ({provider: p, token, onSaved}: PresetCardProps) => {
  const [_] = useTranslation();
  const [timezone] = useUserTimezone();
  const [form, setForm] = useState<PresetForm>(() => presetForm(p));
  const [list, setList] = useState<ModelList>({state: 'idle'});
  const [saving, setSaving] = useState<boolean>(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const mounted = useMounted();
  const listRequest = useLatestRequest();
  const titleId = useId();

  // OpenRouter's catalog is public; UnoRouter lists only with a stored key (the
  // server answers 409 without one, so do not even ask).
  const canList = p.has_key || p.kind === 'openrouter';

  const loadModels = async () => {
    const signal = listRequest.next();
    setList({state: 'loading'});
    try {
      const data = await pedir<{models?: ModelInfo[]}>(
        '/providers/' + encodeURIComponent(p.id) + '/models',
        token,
        {signal},
      );
      if (signal.aborted) {
        return;
      }
      setList({state: 'loaded', models: data?.models ?? []});
    } catch (e) {
      if (signal.aborted) {
        return;
      }
      if (e instanceof SuricatoosApiError && e.status === 409) {
        setList({state: 'needs-key'});
      } else if (e instanceof SuricatoosApiError && e.status === 422) {
        // The stored endpoint is not the official one (old record): saving the
        // provider pins it.
        setList({
          state: 'failed',
          message:
            mensagemDeErro(_, e) +
            ' ' +
            _('Save this provider to pin the official endpoint.'),
        });
      } else {
        setList({state: 'failed', message: mensagemDeErro(_, e)});
      }
    }
  };

  // The live list is fetched when the selector opens, not on mount: nginx
  // rate-limits this API (zone ui_api, shared by the session APIs of the UI)
  // and every preset already carries a free default model.
  const onDropdownOpen = () => {
    if (canList && list.state !== 'loading' && list.state !== 'loaded') {
      void loadModels();
    }
  };

  const save = async () => {
    setSaving(true);
    setNotice(null);
    const apiKey = form.apiKey.trim();
    try {
      const data = await pedir<{provider?: Provider}>('/providers', token, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        // Full replacement: every field goes on every save (an omitted
        // data_policy_ack would withdraw the acknowledgement). An empty api_key
        // keeps the stored key, and base_url is pinned by the server to the
        // official endpoint of the kind.
        body: JSON.stringify({
          id: p.id,
          name: p.name,
          kind: p.kind,
          base_url: '',
          model: form.model.trim(),
          eu_region: p.eu_region,
          zdr: p.zdr,
          enabled: form.enabled,
          data_policy_ack: form.ack,
          api_key: apiKey,
        }),
      });
      if (!mounted.current) {
        return;
      }
      if (data?.provider) {
        onSaved(data.provider);
        setForm(presetForm(data.provider));
      } else {
        setForm(f => ({...f, apiKey: ''}));
      }
      // A save can fix what the list complained about (the stored key for a
      // 409, the endpoint pinned to the official one for a 422): forget that
      // answer, and any request still on the way, so the next open asks again.
      // A list already loaded stays.
      listRequest.abort();
      setList(l => (l.state === 'loaded' ? l : {state: 'idle'}));
      setNotice({text: _('Provider saved.'), error: false});
    } catch (e) {
      if (mounted.current) {
        setNotice({text: mensagemDeErro(_, e), error: true});
      }
    } finally {
      if (mounted.current) {
        setSaving(false);
      }
    }
  };

  const status = providerStatus(_, p);

  // "Recorded on…" describes the saved acknowledgement, so it shows only while
  // the box is still checked: unchecking it means saving will withdraw it. The
  // server records WHEN; "by" only appears for a real identity, never for the
  // UNKNOWN_OPERATOR marker.
  let ackLine = _('Required to enable this provider.');
  if (form.ack && p.data_policy_ack === true) {
    const by = p.data_policy_ack_by ?? '';
    const at = p.data_policy_ack_at ?? '';
    const date = at === '' ? '' : formatApiDate(at, timezone);
    if (date === '') {
      ackLine = _('Acknowledgement recorded');
    } else if (by === '' || by === UNKNOWN_OPERATOR) {
      ackLine = _('Acknowledgement recorded on {{- date}}', {date});
    } else {
      ackLine = _('Acknowledgement recorded by {{- by}} on {{- date}}', {
        by,
        date,
      });
    }
  }

  let modelHint: string | undefined;
  if (!canList || list.state === 'needs-key') {
    modelHint = _('Save the key to list the models.');
  } else if (list.state === 'idle') {
    modelHint = _('Open the list to load the free models.');
  } else if (list.state === 'loading') {
    modelHint = _('Loading...');
  }

  const keyPage = KEY_PAGE[p.kind] ?? '';
  const last4 = p.key_last4 ?? '';
  const canEnable = form.ack && (p.has_key || form.apiKey.trim() !== '');
  const options = modelOptions(
    list.state === 'loaded' ? list.models : [],
    [p.model ?? '', form.model],
    _('(structured output)'),
  );

  return (
    <Paper withBorder aria-labelledby={titleId} p="md" radius="md" role="group">
      <Stack gap="sm">
        <Group align="flex-start" justify="space-between" wrap="nowrap">
          <div>
            <Text fw={700} id={titleId}>
              {p.name}
            </Text>
            <Text c="dimmed" size="xs">
              {p.base_url}
            </Text>
          </div>
          <Badge color={status.color} data-provider-status="" variant="light">
            {status.label}
          </Badge>
        </Group>

        {status.hint !== null && (
          <Text c={status.hintColor} size="xs">
            {status.hint}
          </Text>
        )}

        <TextInput
          autoComplete="new-password"
          description={
            p.has_key
              ? _(
                  'A key is saved (•••• {{- last4}}). Paste a new one only to replace it.',
                  {last4},
                )
              : _('Paste the provider API key.')
          }
          label={_('API key')}
          placeholder={p.has_key ? '•••• ' + last4 : ''}
          type="password"
          value={form.apiKey}
          onChange={e => {
            const apiKey = e.currentTarget.value;
            setForm(f => ({...f, apiKey}));
          }}
        />
        {keyPage !== '' && (
          <Text c="dimmed" size="xs">
            {_('Generate the key at:')}{' '}
            <Anchor
              href={keyPage}
              rel="noopener noreferrer"
              size="xs"
              target="_blank"
            >
              {keyPage}
            </Anchor>
          </Text>
        )}

        <Select
          searchable
          allowDeselect={false}
          data={options}
          description={modelHint}
          error={
            list.state === 'failed' ? (
              <span role="alert">{list.message}</span>
            ) : undefined
          }
          label={_('Model')}
          nothingFoundMessage={
            list.state === 'loading'
              ? _('Loading...')
              : _('No free model found.')
          }
          placeholder={_('Choose a free model')}
          rightSection={
            list.state === 'loading' ? (
              <Loader aria-hidden size="xs" />
            ) : undefined
          }
          value={form.model === '' ? null : form.model}
          onChange={v => setForm(f => ({...f, model: v ?? f.model}))}
          onDropdownOpen={onDropdownOpen}
        />

        <AckCheckbox
          checked={form.ack}
          description={ackLine}
          onChange={ack =>
            // Without the acknowledgement the server refuses to enable a free
            // model (422), so taking it back also turns the provider off.
            setForm(f => ({...f, ack, enabled: ack ? f.enabled : false}))
          }
        />

        <Switch
          checked={form.enabled}
          description={
            !form.enabled && !canEnable
              ? _('To enable, paste the key and confirm the acknowledgement.')
              : undefined
          }
          disabled={!form.enabled && !canEnable}
          label={_('Enable')}
          onChange={e => {
            const enabled = e.currentTarget.checked;
            setForm(f => ({...f, enabled}));
          }}
        />

        <Group align="center" gap="sm">
          <Button loading={saving} onClick={() => void save()}>
            {_('Save')}
          </Button>
          <NoticeText notice={notice} />
        </Group>
      </Stack>
    </Paper>
  );
};

const FreeModels = ({
  presets,
  providers,
  token,
  deleting,
  notice,
  noticeRef,
  onSaved,
  onDelete,
}: FreeModelsProps) => {
  const [_] = useTranslation();
  const isPreset = (p: Provider) =>
    presets.includes(p.id) && FREE_KINDS.includes(p.kind);
  // Only the presets are configured here, and the planner's default order uses
  // only them. Any other provider is listed read-only, with Delete: a generic
  // kind cannot even be saved again while only free models are allowed (422).
  const others = providers.filter(p => !isPreset(p));

  return (
    <Stack gap="md" maw={760}>
      <Alert
        color="blue"
        role="note"
        title={_('Free models only')}
        variant="light"
      >
        {_(
          'Only the free models of OpenRouter and UnoRouter are available (zero cost). Paste the API key of each provider and confirm the acknowledgement to enable it.',
        )}
      </Alert>

      {presets.map(id => {
        const p = providers.find(x => x.id === id);
        if (p === undefined) {
          return (
            <Paper key={id} withBorder p="md" radius="md">
              <Text fw={700}>{id}</Text>
              <Text c="dimmed" size="sm">
                {_(
                  'This preset does not exist on the server yet. The control-plane creates it (disabled, without a key) when it starts.',
                )}
              </Text>
            </Paper>
          );
        }
        return isPreset(p) ? (
          <PresetCard key={id} provider={p} token={token} onSaved={onSaved} />
        ) : null;
      })}

      {others.length > 0 && (
        <Paper withBorder p="md" radius="md">
          <Stack gap="sm">
            <Text fw={700}>{_('Other providers (read-only)')}</Text>
            {others.map(p => (
              <Group
                key={p.id}
                align="flex-start"
                justify="space-between"
                wrap="wrap"
              >
                <Stack gap={4}>
                  <ProviderSummary provider={p} />
                  <Text c="dimmed" size="xs">
                    {FREE_KINDS.includes(p.kind)
                      ? _(
                          'While only free models are allowed, only the presets can be configured and the planner uses only them: it ignores this provider (unless AI_PLANNER_PROVIDER_ID lists it). Delete this provider and use the preset.',
                        )
                      : _(
                          'Generic (OpenAI-compatible) providers cannot be used while only free models are allowed. Delete this provider and use the preset.',
                        )}
                  </Text>
                </Stack>
                <DeleteAction
                  busy={deleting.has(p.id)}
                  name={p.name}
                  onConfirm={() => onDelete(p)}
                />
              </Group>
            ))}
          </Stack>
        </Paper>
      )}

      <NoticeText notice={notice} statusRef={noticeRef} />
    </Stack>
  );
};

// Free-models rule OFF: the original generic form (any kind, EU/ZDR flags).
const GenericProviders = ({
  providers,
  token,
  deleting,
  notice,
  noticeRef,
  onNotice,
  onSaved,
  onDelete,
}: GenericProvidersProps) => {
  const [_] = useTranslation();
  const [form, setForm] = useState<FormState>({...EMPTY});
  const [saving, setSaving] = useState<boolean>(false);
  const mounted = useMounted();

  // A provider deleted while being edited leaves the form.
  useEffect(() => {
    if (form.id !== '' && !providers.some(p => p.id === form.id)) {
      const id = setTimeout(() => setForm({...EMPTY}), 0);
      return () => clearTimeout(id);
    }
  }, [providers, form.id]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm(f => ({...f, [k]: v}));
  };

  const onKind = (k: string) => {
    setForm(f => ({
      ...f,
      kind: k,
      base_url: f.base_url || KIND_DEFAULT_URL[k] || '',
    }));
  };

  const save = async () => {
    onNotice(null);
    setSaving(true);
    try {
      const data = await pedir<{provider?: Provider}>('/providers', token, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        // Full replacement: every field goes on every save (an omitted
        // data_policy_ack would withdraw the acknowledgement). An empty
        // api_key keeps the stored key.
        body: JSON.stringify({
          id: form.id || undefined,
          name: form.name.trim(),
          kind: form.kind,
          base_url: form.base_url.trim(),
          model: form.model.trim(),
          eu_region: form.eu_region,
          zdr: form.zdr,
          enabled: form.enabled,
          data_policy_ack: form.data_policy_ack,
          api_key: form.api_key.trim(),
        }),
      });
      if (!mounted.current) {
        return;
      }
      if (data?.provider) {
        onSaved(data.provider);
      }
      setForm({...EMPTY});
      onNotice({text: _('Provider saved.'), error: false});
    } catch (e) {
      if (mounted.current) {
        onNotice({text: mensagemDeErro(_, e), error: true});
      }
    } finally {
      if (mounted.current) {
        setSaving(false);
      }
    }
  };

  const edit = (p: Provider) => {
    onNotice(null);
    setForm({
      id: p.id,
      name: p.name,
      kind: p.kind,
      base_url: p.base_url,
      model: p.model ?? '',
      eu_region: p.eu_region,
      zdr: p.zdr,
      enabled: p.enabled,
      data_policy_ack: p.data_policy_ack === true,
      api_key: '',
    });
  };

  return (
    <Stack gap="md">
      <NoticeText notice={notice} statusRef={noticeRef} />

      {providers.length === 0 ? (
        <Text c="dimmed">{_('No providers configured.')}</Text>
      ) : (
        <Stack gap="xs">
          {providers.map(p => (
            <Group key={p.id} justify="space-between" wrap="nowrap">
              <ProviderSummary provider={p} />
              <Group gap="xs" wrap="nowrap">
                <Button
                  aria-label={_('Edit: {{- name}}', {name: p.name})}
                  size="xs"
                  variant="default"
                  onClick={() => edit(p)}
                >
                  {_('Edit')}
                </Button>
                <DeleteAction
                  busy={deleting.has(p.id)}
                  name={p.name}
                  onConfirm={() => onDelete(p)}
                />
              </Group>
            </Group>
          ))}
        </Stack>
      )}

      <Text fw={600}>
        {form.id !== '' ? _('Edit provider') : _('Add provider')}
      </Text>
      <Group grow>
        <TextInput
          label={_('Name')}
          value={form.name}
          onChange={e => set('name', e.currentTarget.value)}
        />
        <Select
          allowDeselect={false}
          data={['openrouter', 'unorouter', 'openai_compatible']}
          label={_('Type')}
          value={form.kind}
          onChange={v => onKind(v ?? 'openrouter')}
        />
      </Group>
      <Group grow>
        <TextInput
          label={_('Base URL')}
          value={form.base_url}
          onChange={e => set('base_url', e.currentTarget.value)}
        />
        <TextInput
          label={_('Model')}
          value={form.model}
          onChange={e => set('model', e.currentTarget.value)}
        />
      </Group>
      <TextInput
        autoComplete="new-password"
        label={_('API key (leave blank to keep the current one)')}
        type="password"
        value={form.api_key}
        onChange={e => set('api_key', e.currentTarget.value)}
      />
      <Group>
        <Switch
          checked={form.eu_region}
          label={_('EU region')}
          onChange={e => set('eu_region', e.currentTarget.checked)}
        />
        <Switch
          checked={form.zdr}
          label={_('Zero data retention (ZDR)')}
          onChange={e => set('zdr', e.currentTarget.checked)}
        />
        <Switch
          checked={form.enabled}
          label={_('Enabled')}
          onChange={e => set('enabled', e.currentTarget.checked)}
        />
      </Group>
      <AckCheckbox
        checked={form.data_policy_ack}
        onChange={ack => set('data_policy_ack', ack)}
      />
      <Text c="dimmed" size="xs">
        {_(
          'A provider can be enabled only if it is EU region and ZDR, or if it uses a free model on the official OpenRouter/UnoRouter endpoint with the data-policy acknowledgement.',
        )}
      </Text>
      <Group>
        <Button loading={saving} onClick={() => void save()}>
          {_('Save')}
        </Button>
        {form.id !== '' && (
          <Button variant="default" onClick={() => setForm({...EMPTY})}>
            {_('Cancel')}
          </Button>
        )}
      </Group>
    </Stack>
  );
};

const AiProvidersPage: React.FC = () => {
  const [_] = useTranslation();
  const gmp = useGmp();
  const token: string = gmp.session.token ?? '';

  const [policy, setPolicy] = useState<Policy | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  // Ids being deleted: each delete clears only its own busy state.
  const [deleting, setDeleting] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );
  const [notice, setNotice] = useState<Notice | null>(null);
  const mounted = useMounted();
  // When a delete works, the button that was pressed leaves the page with the
  // provider and the keyboard focus would fall to the top of the document. It
  // goes to the notice that says so ("Provider deleted."), once that is on the
  // page, unless the operator went on to something else while the request ran.
  const noticeRegion = useRef<HTMLDivElement>(null);
  const focusNotice = useRef<boolean>(false);

  const load = useCallback(
    async (signal: AbortSignal) => {
      await Promise.resolve();
      setLoading(true);
      setLoadError('');
      try {
        const [rawPolicy, data] = await Promise.all([
          pedir<Partial<Policy>>('/policy', token, {signal}).catch(
            (e: unknown) => {
              if (e instanceof SuricatoosApiError && e.status === 404) {
                return LEGACY_POLICY;
              }
              throw e;
            },
          ),
          pedir<{providers?: Provider[]}>('/providers', token, {signal}),
        ]);
        if (signal.aborted) {
          return;
        }
        setPolicy(readPolicy(rawPolicy));
        setProviders(data?.providers ?? []);
      } catch (e) {
        if (signal.aborted) {
          return;
        }
        setPolicy(null);
        setLoadError(
          e instanceof SuricatoosApiError && e.status === 404
            ? _(
                'AI provider configuration was not found on the server. Check that it is enabled (AI_CONFIG_ENABLED=true).',
              )
            : mensagemDeErro(_, e),
        );
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [token, _],
  );

  // Unmounting (or a new token) aborts the load in flight: its late answer
  // must not overwrite the state of the page that replaced it.
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        void load(controller.signal);
      }
    });
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (focusNotice.current) {
      focusNotice.current = false;
      if (focusIsFree()) {
        noticeRegion.current?.focus();
      }
    }
  }, [notice]);

  // The POST answers with the saved provider: the list is updated in place
  // instead of reloaded, since every call counts against the nginx rate limit.
  const onSaved = useCallback((saved: Provider) => {
    setProviders(list => {
      if (list.some(x => x.id === saved.id)) {
        return list.map(x => (x.id === saved.id ? saved : x));
      }
      return [...list, saved].sort((a, b) =>
        a.name === b.name
          ? a.id.localeCompare(b.id)
          : a.name.localeCompare(b.name),
      );
    });
  }, []);

  const onDelete = useCallback(
    async (p: Provider) => {
      setDeleting(ids => new Set(ids).add(p.id));
      setNotice(null);
      try {
        await pedir<null>('/providers/' + encodeURIComponent(p.id), token, {
          method: 'DELETE',
        });
        if (!mounted.current) {
          return;
        }
        setProviders(list => list.filter(x => x.id !== p.id));
        focusNotice.current = true;
        setNotice({text: _('Provider deleted.'), error: false});
      } catch (e) {
        if (mounted.current) {
          setNotice({text: mensagemDeErro(_, e), error: true});
        }
      } finally {
        if (mounted.current) {
          setDeleting(ids => {
            const rest = new Set(ids);
            rest.delete(p.id);
            return rest;
          });
        }
      }
    },
    [token, _, mounted],
  );

  // While it loads there is no body: the loader is in the live region below,
  // which stays on the page.
  let body: React.ReactNode = null;
  if (!loading) {
    if (loadError !== '') {
      body = (
        <Alert color="red" variant="light">
          {loadError}
        </Alert>
      );
    } else if (policy?.free_models_only === true) {
      body = (
        <FreeModels
          deleting={deleting}
          notice={notice}
          noticeRef={noticeRegion}
          presets={policy.presets}
          providers={providers}
          token={token}
          onDelete={p => void onDelete(p)}
          onSaved={onSaved}
        />
      );
    } else {
      body = (
        <GenericProviders
          deleting={deleting}
          notice={notice}
          noticeRef={noticeRegion}
          providers={providers}
          token={token}
          onDelete={p => void onDelete(p)}
          onNotice={setNotice}
          onSaved={onSaved}
        />
      );
    }
  }

  // With only free models, the planner uses only the presets: the read-only
  // providers do not count in the summary or in the warning.
  const counted =
    policy?.free_models_only === true
      ? providers.filter(
          p => policy.presets.includes(p.id) && FREE_KINDS.includes(p.kind),
        )
      : providers;
  const enabledCount = counted.filter(p => p.enabled).length;
  const keyCount = counted.filter(p => p.has_key).length;
  const totalCount =
    policy?.free_models_only === true
      ? policy.presets.length
      : providers.length;

  return (
    <Stack
      gap="md"
      p="md"
      // The ui-lib table styles set --text-color on :root to gray-6, which
      // overrides Mantine's Text default. Keep primary text readable here while
      // leaving dimmed and explicit colors untouched.
      style={
        {'--text-color': 'var(--mantine-color-text)'} as React.CSSProperties
      }
    >
      <PageTitle title={_('AI Providers')} />
      <Text component="h2" fw={700} size="lg">
        {_('AI Providers')}
      </Text>
      {policy !== null && (
        <Text c="dimmed" size="sm">
          {policy.free_models_only
            ? _(
                'LLM providers used to draft remediation plans. Keys are stored encrypted and never shown.',
              )
            : _(
                'Configure LLM providers (OpenRouter, UnoRouter and others) used to draft remediation plans. Keys are stored encrypted and never shown.',
              )}
        </Text>
      )}
      {policy !== null && !loading && loadError === '' && (
        <Group gap="xs" wrap="wrap">
          <Badge color={enabledCount > 0 ? 'green' : 'yellow'} variant="light">
            {_('{{enabled}} of {{total}} providers enabled', {
              enabled: enabledCount,
              total: totalCount,
            })}
          </Badge>
          <Badge color={keyCount > 0 ? 'blue' : 'yellow'} variant="light">
            {_('{{count}} with API key', {
              count: keyCount,
            })}
          </Badge>
        </Group>
      )}
      {policy !== null &&
        !loading &&
        loadError === '' &&
        enabledCount === 0 && (
          <Alert color="yellow" role="note" variant="light">
            {keyCount === 0
              ? _(
                  'No provider has an API key configured. Add a key and enable a provider so the Command Center can draft remediation plans.',
                )
              : _(
                  'No AI provider is enabled. Enable a configured provider so the Command Center can draft remediation plans.',
                )}
          </Alert>
        )}
      <LiveRegion role="status">
        {loading && (
          <>
            <Loader />
            <VisuallyHidden>{_('Loading...')}</VisuallyHidden>
          </>
        )}
      </LiveRegion>
      {body}
    </Stack>
  );
};

export default AiProvidersPage;
