/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/* Suricatoos: native GSA page to activate a Suricatoos agent for a tenant in one
 * command. Pick a TENANT + a platform → the control-plane
 * (/agent/provision/enroll-command, behind the nginx session gate: the GSA
 * cookie plus the session token, validated by the gsad) mints a fresh
 * per-tenant token and returns a ready-to-run command with the token
 * already embedded — the dynamic per-tenant token. Renders inside the GSA shell. */

import React, {useState, useCallback, useEffect, useId, useRef} from 'react';
import {VisuallyHidden} from '@mantine/core';
import {flushSync} from 'react-dom';
import Button from 'web/components/form/Button';
import Layout from 'web/components/layout/Layout';
import PageTitle from 'web/components/layout/PageTitle';
import Section from 'web/components/section/Section';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import useUserTimezone from 'web/hooks/useUserTimezone';
import {
  apiErrorMessage,
  apiRequest,
  isSessionExpired,
  SuricatoosApiError,
} from 'web/utils/suricatoos-api';
import {SurColors} from 'web/utils/suricatoos-colors';
import {formatApiDate} from 'web/utils/suricatoos-date';
import LiveRegion from 'web/utils/SuricatoosLive';
import Theme from 'web/utils/theme';

interface EnrollResponse {
  tenant: string;
  target: string;
  command: string;
  server: string;
  ca_pin: string;
  image?: string;
  token_id: string;
  max_uses: number;
  expires_at: string;
}

const TARGETS: Array<{id: string; label: string}> = [
  {id: 'docker', label: 'Docker'},
  {id: 'linux', label: 'Linux'},
  {id: 'darwin', label: 'macOS'},
  {id: 'windows', label: 'Windows'},
];

// The colors are the ones of the theme, which has one for each color scheme: the
// text takes the color of the page (light in the dark scheme), so a background
// fixed in a light color made the command unreadable there.
const codeBoxStyle: React.CSSProperties = {
  display: 'block',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
  fontFamily: 'monospace',
  fontSize: '13px',
  background: SurColors.codeBg,
  color: SurColors.text,
  border: `1px solid ${SurColors.codeBorder}`,
  borderRadius: '6px',
  padding: '12px 14px',
  margin: '10px 0',
};

const selectStyle: React.CSSProperties = {
  padding: '6px 10px',
  fontSize: '14px',
  background: SurColors.surface,
  color: SurColors.text,
  border: `1px solid ${SurColors.controlBorder}`,
  borderRadius: '4px',
  minWidth: '220px',
};

const avisoStyle: React.CSSProperties = {
  color: SurColors.text,
  fontSize: '12px',
  borderLeft: `3px solid ${Theme.severityWarnYellow}`,
  padding: '2px 0 2px 8px',
  margin: '0 0 10px',
};

const DownloadsPage = () => {
  const [_] = useTranslation();
  const [timezone] = useUserTimezone();
  const gmp = useGmp();
  const token: string = gmp.session.token ?? '';
  const [tenants, setTenants] = useState<string[]>([]);
  const [tenant, setTenant] = useState<string>('');
  const [target, setTarget] = useState<string>('');
  const [resp, setResp] = useState<EnrollResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  // Two errors, each in its own context: the tenant list that did not load, and
  // the command that was not generated.
  const [tenantsError, setTenantsError] = useState<Error | null>(null);
  const [commandError, setCommandError] = useState<Error | null>(null);
  // 'manual': the page could not copy and says to press Ctrl+C
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle');
  const command = useRef<HTMLElement>(null);
  // ids that tie the label and the error messages to the select
  const tenantId = useId();
  const tenantsErrorId = useId();
  const commandErrorId = useId();

  // Load the tenant list on mount (behind the nginx session gate: cookie +
  // token, which the shared client adds). Aborted on unmount.
  useEffect(() => {
    const controller = new AbortController();
    apiRequest<{tenants?: string[]}>('/agent/provision/tenants', token, {
      signal: controller.signal,
      headers: {Accept: 'application/json'},
    })
      .then(d => {
        const ts: string[] = d?.tenants || [];
        setTenants(ts);
        if (ts.length === 1) {
          setTenant(ts[0]);
        }
      })
      .catch(e => {
        if (!controller.signal.aborted) {
          setTenantsError(e as Error);
        }
      });
    return () => controller.abort();
  }, [token]);

  const pick = useCallback(
    async (tgt: string) => {
      if (!tenant) {
        setCommandError(new Error(_('Select a tenant first')));
        return;
      }
      setTarget(tgt);
      setResp(null);
      setCommandError(null);
      setCopy('idle');
      setLoading(true);
      try {
        // retry: false — this GET mints a new enrollment token on every call:
        // repeating it after a lost answer could mint a second one.
        const data = await apiRequest<EnrollResponse>(
          `/agent/provision/enroll-command?tenant=${encodeURIComponent(tenant)}&target=${encodeURIComponent(tgt)}`,
          token,
          {headers: {Accept: 'application/json'}, retry: false},
        );
        setResp(data);
      } catch (e) {
        setCommandError(e as Error);
      } finally {
        setLoading(false);
      }
    },
    [tenant, token, _],
  );

  // Selects the command, so what the operator copies by hand is what the page
  // shows.
  const selectCommand = useCallback(() => {
    const node = command.current;
    const selection = window.getSelection();
    if (node && selection) {
      const range = document.createRange();
      range.selectNodeContents(node);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }, []);

  const copyCommand = useCallback(async () => {
    if (!resp?.command) {
      return;
    }
    // The note of a second click is the same text in the same live region, and a
    // text that stays there is not announced: empty the region now (flushSync puts
    // it in the DOM before the copy below, which can end in the same task), so the
    // result goes in again, as a new insertion.
    flushSync(() => setCopy('idle'));
    // Select first: wherever the copy does not work the operator only has to
    // press Ctrl+C. A page opened over HTTP has no navigator.clipboard (the
    // browser gives it only to a secure context), and a browser may also refuse.
    selectCommand();
    try {
      await navigator.clipboard.writeText(resp.command);
      setCopy('copied');
      return;
    } catch {
      // no clipboard API, or it refused: the old command comes next
    }
    // Deprecated, but it still works in a page without a secure context, from
    // the click that asked for the copy, with the command selected.
    const legacyExecCommand = (
      document as unknown as {execCommand?: (command: string) => boolean}
    ).execCommand;
    let done = false;
    try {
      done = legacyExecCommand?.('copy') ?? false;
    } catch {
      done = false;
    }
    setCopy(done ? 'copied' : 'manual');
  }, [resp, selectCommand]);

  const tenantsErrorText = (e: Error): string =>
    isSessionExpired(e)
      ? _('Session expired. Sign in again to activate agents.')
      : _('Error loading the tenants: {{- error}}', {
          error:
            e instanceof SuricatoosApiError ? apiErrorMessage(_, e) : e.message,
        });

  const commandErrorText = (e: Error): string =>
    isSessionExpired(e)
      ? _('Session expired. Sign in again to activate agents.')
      : _('Error generating the command: {{- error}}', {
          error:
            e instanceof SuricatoosApiError ? apiErrorMessage(_, e) : e.message,
        });

  const describedBy = tenantsError
    ? tenantsErrorId
    : commandError
      ? commandErrorId
      : undefined;

  return (
    <>
      <PageTitle title={_('Activate Agent')} />
      <Layout flex="column">
        <Section title={_('Activate a Suricatoos Agent')} />
        <Layout flex="column">
          <p>
            {_(
              'Choose the tenant and the platform — the command already carries the token of the tenant (dynamic). Copy it and run it on the host.',
            )}
          </p>
          <Layout>
            <label
              htmlFor={tenantId}
              style={{marginRight: '10px', alignSelf: 'center'}}
            >
              {_('Tenant')}:
            </label>
            <select
              aria-describedby={describedBy}
              id={tenantId}
              style={selectStyle}
              value={tenant}
              onChange={e => {
                setTenant(e.target.value);
                setResp(null);
                setCommandError(null);
              }}
            >
              <option value="">{_('— select —')}</option>
              {tenants.map(t => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Layout>
          {tenantsError ? (
            <p
              id={tenantsErrorId}
              role="alert"
              style={{color: SurColors.dangerText}}
            >
              {tenantsErrorText(tenantsError)}
            </p>
          ) : null}
          <Layout style={{marginTop: '12px'}}>
            {TARGETS.map(t => (
              <div key={t.id} style={{marginRight: '10px'}}>
                <Button
                  disabled={!tenant}
                  title={t.label}
                  onClick={() => pick(t.id)}
                >
                  {t.label}
                </Button>
              </div>
            ))}
          </Layout>

          <LiveRegion role="status">
            {loading && <p>{_('Generating command…')}</p>}
          </LiveRegion>
          {commandError ? (
            <p
              id={commandErrorId}
              role="alert"
              style={{color: SurColors.dangerText}}
            >
              {commandErrorText(commandError)}
            </p>
          ) : null}
          {resp ? (
            <div>
              <p style={{marginTop: '14px'}}>
                <b>{TARGETS.find(t => t.id === target)?.label}</b> —{' '}
                {_('tenant')} <b>{resp.tenant}</b>
                {_(', run it on the host:')}
              </p>
              <code ref={command} style={codeBoxStyle}>
                {resp.command}
              </code>
              {resp.target === 'windows' ? (
                <p style={avisoStyle}>
                  {_(
                    'Windows: paste into a PowerShell/cmd opened as Administrator. Do not run as SYSTEM (RMM, Intune, GPO, PsExec -s) — the one-liner refuses; for mass deployment, download install.ps1 to a protected folder and run it with -File.',
                  )}
                </p>
              ) : null}
              <Layout>
                <Button title={_('Copy')} onClick={() => void copyCommand()}>
                  {copy === 'copied' ? _('Copied ✓') : _('Copy')}
                </Button>
                {/* the result of the copy, said aloud without moving the focus:
                    the region is on the page before the click */}
                <LiveRegion role="status">
                  {copy === 'copied' && (
                    <VisuallyHidden>{_('Copied ✓')}</VisuallyHidden>
                  )}
                  {copy === 'manual' && (
                    <span
                      style={{
                        alignSelf: 'center',
                        color: SurColors.text,
                        fontSize: '13px',
                        marginLeft: '12px',
                      }}
                    >
                      {_('The command is selected. Press Ctrl+C to copy it.')}
                    </span>
                  )}
                </LiveRegion>
              </Layout>
              <p style={{color: SurColors.dimText, fontSize: '12px'}}>
                {resp.max_uses > 1
                  ? _('Deployment token (up to {{max}} hosts)', {
                      max: String(resp.max_uses),
                    })
                  : _('Single-use token')}
                {resp.expires_at
                  ? ' · ' +
                    _('expires on {{- date}}', {
                      date: formatApiDate(resp.expires_at, timezone),
                    })
                  : ''}
              </p>
            </div>
          ) : null}
        </Layout>
      </Layout>
    </>
  );
};

export default DownloadsPage;
