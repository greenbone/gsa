/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/* Suricatoos: native GSA page for the endpoint agents (posture + online/offline
 * + on-demand scan). Renders inside the GSA shell. Data comes from the ingest
 * (/agents/data.json) and the "scan now" trigger from the control-plane
 * (/agents/scan) — both behind the nginx session gate (the GSA cookie plus the
 * session token, validated by the gsad). Distinct from Greenbone's own "Agents"
 * feature (/agents). */

import React, {useState, useEffect, useCallback, useMemo, useRef} from 'react';
import {showSuccessNotification} from '@greenbone/ui-lib';
import SeverityBar from 'web/components/bar/SeverityBar';
import Button from 'web/components/form/Button';
import Layout from 'web/components/layout/Layout';
import PageTitle from 'web/components/layout/PageTitle';
import Link from 'web/components/link/Link';
import Section from 'web/components/section/Section';
import Table from 'web/components/table/StripedTable';
import TableBody from 'web/components/table/TableBody';
import TableData from 'web/components/table/TableData';
import TableHead from 'web/components/table/TableHead';
import TableHeader from 'web/components/table/TableHeader';
import TableRow from 'web/components/table/TableRow';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import SortDirection, {type SortDirectionType} from 'web/utils/sort-direction';
import {
  apiErrorMessage,
  apiRequest,
  isSessionExpired,
  usePolling,
} from 'web/utils/suricatoosApi';
import {PILL_COLORS, SurColors} from 'web/utils/suricatoosColors';
import {formatApiRelativeTime as relTime} from 'web/utils/suricatoosDate';
import LiveRegion from 'web/utils/suricatoosLive';

interface Agent {
  host: string;
  task: string;
  task_id: string;
  severity: number;
  threat: string;
  findings: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  last_report: string;
  report_id: string;
  reports: number;
  last_seen: string;
  online: boolean;
  status: string;
}

const badgeStyle = (bg: string): React.CSSProperties => ({
  display: 'inline-block',
  padding: '2px 9px',
  borderRadius: '10px',
  fontWeight: 600,
  fontSize: '12px',
  color: '#ffffff',
  backgroundColor: bg,
  whiteSpace: 'nowrap',
});

const StatusPill = ({agent}: {agent: Agent}) => {
  const [_] = useTranslation();
  let bg: string = PILL_COLORS.unknown;
  let label = _('Unknown');
  if (agent.status === 'online') {
    bg = PILL_COLORS.online;
    label = _('Online');
  } else if (agent.status === 'offline') {
    bg = PILL_COLORS.offline;
    label = _('Offline');
  }
  return (
    <span>
      <span style={badgeStyle(bg)}>{label}</span>
      {agent.last_seen ? (
        <div style={{color: SurColors.dimText, fontSize: '11px', marginTop: '3px'}}>
          {_('check-in {{- time}}', {time: relTime(agent.last_seen)})}
        </div>
      ) : null}
    </span>
  );
};

const EndpointAgentsPage = () => {
  const [_] = useTranslation();
  const gmp = useGmp();
  const token: string = gmp.session.token ?? '';
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<string>('severity');
  const [sortDir, setSortDir] = useState<SortDirectionType>(SortDirection.DESC);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const data = await apiRequest<Agent[]>('/agents/data.json', token, {
          signal,
          headers: {Accept: 'application/json'},
        });
        setAgents(data ?? []);
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  // Every 30 s, one request at a time, nothing while the tab is hidden; a 401
  // stops it for good. `error` is the error of loading the agents (or of the
  // session, which also ends a scan request).
  const {error, setError, refresh} = usePolling(load, 30000);

  // The error of a scan request is the error of that request, not of loading the
  // agents: the table is fine. It is told for its host, in a region of its own.
  const [scanError, setScanError] = useState<{
    host: string;
    error: unknown;
  } | null>(null);

  // The agent collects ~60 s after a scan request: one extra refresh at 70 s,
  // besides the polling. Never armed once the page is gone (the POST may end
  // after it), and the pending ones are cancelled on unmount.
  const mounted = useRef(false);
  const followUps = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    mounted.current = true;
    const pending = followUps.current;
    return () => {
      mounted.current = false;
      for (const t of pending) {
        clearTimeout(t);
      }
      pending.clear();
    };
  }, []);

  const scanNow = useCallback(
    async (host: string) => {
      setScanError(null);
      try {
        await apiRequest(`/agents/scan?id=${encodeURIComponent(host)}`, token, {
          method: 'POST',
        });
        showSuccessNotification(
          '',
          _('Scan requested for {{- host}} — new collection in ~60 s.', {host}),
        );
        if (!mounted.current) {
          return;
        }
        const t = setTimeout(() => {
          followUps.current.delete(t);
          void refresh();
        }, 70000);
        followUps.current.add(t);
      } catch (e) {
        // An expired session is the session of the whole page; anything else
        // belongs to this scan.
        if (isSessionExpired(e)) {
          setError(e);
        } else if (mounted.current) {
          setScanError({host, error: e});
        }
      }
    },
    [refresh, setError, token, _],
  );

  const onSortChange = useCallback((field: string) => {
    setSortBy(prev => {
      if (prev === field) {
        setSortDir(d =>
          d === SortDirection.ASC ? SortDirection.DESC : SortDirection.ASC,
        );
        return prev;
      }
      setSortDir(SortDirection.ASC);
      return field;
    });
  }, []);

  const sorted = useMemo(() => {
    const dir = sortDir === SortDirection.DESC ? -1 : 1;
    return [...agents].sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case 'host':
          cmp = a.host.localeCompare(b.host);
          break;
        case 'status':
          cmp = String(a.status).localeCompare(String(b.status));
          break;
        case 'findings':
          cmp = a.findings - b.findings;
          break;
        case 'last':
          cmp =
            (Date.parse(a.last_report) || 0) - (Date.parse(b.last_report) || 0);
          break;
        default:
          cmp = a.severity - b.severity;
      }
      return cmp * dir;
    });
  }, [agents, sortBy, sortDir]);

  const sortProps = {
    currentSortBy: sortBy,
    currentSortDir: sortDir,
    onSortChange,
  };

  return (
    <React.Fragment>
      <PageTitle title={_('Endpoint Agents')} />
      <Layout flex="column">
        <Section title={_('Endpoint Agents')} />
        <Layout flex="column">
          <div style={{margin: '0 0 12px'}}>
            <Button
              disabled={isSessionExpired(error)}
              title={_('Refresh')}
              onClick={() => {
                setScanError(null);
                void refresh();
              }}
            >
              {_('Refresh')}
            </Button>
          </div>
            {error ? (
              <p role="alert" style={{color: SurColors.dangerText}}>
                {isSessionExpired(error)
                  ? _(
                      'Session expired. Sign in again to see the endpoint agents.',
                    )
                  : _('Error loading the agents: {{- error}}', {
                      error: apiErrorMessage(_, error),
                    })}
              </p>
            ) : null}
            <LiveRegion role="alert">
              {scanError !== null && (
                <p style={{color: SurColors.dangerText}}>
                  {_('Error requesting the scan of {{- host}}: {{- error}}', {
                    host: scanError.host,
                    error: apiErrorMessage(_, scanError.error),
                  })}
                </p>
              )}
            </LiveRegion>
            <LiveRegion role="status">
              {loading && <p>{_('Loading...')}</p>}
            </LiveRegion>
            {loading ? null : agents.length === 0 ? (
              <p>
                {_('No agents yet. Install one from the Activate Agent page.')}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead {...sortProps} sortBy="host" title={_('Host')} />
                    <TableHead {...sortProps} sortBy="status" title={_('Status')} />
                    <TableHead
                      {...sortProps}
                      sortBy="severity"
                      title={_('Severity')}
                    />
                    <TableHead
                      {...sortProps}
                      sortBy="findings"
                      title={_('Findings')}
                    />
                    <TableHead
                      {...sortProps}
                      sortBy="last"
                      title={_('Last Report')}
                    />
                    <TableHead title={_('Actions')} />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map(agent => (
                    <TableRow key={agent.host}>
                      <TableData>
                        <b>{agent.host}</b>
                        <div style={{color: SurColors.dimText, fontSize: '11px'}}>
                          {agent.task}
                        </div>
                      </TableData>
                      <TableData>
                        <StatusPill agent={agent} />
                      </TableData>
                      <TableData>
                        <SeverityBar severity={agent.severity} />
                      </TableData>
                      <TableData>
                        <span style={{whiteSpace: 'nowrap'}}>
                          <b>{agent.findings}</b> {_('findings')}
                        </span>
                        {agent.findings > 0 ? (
                          <div style={{color: SurColors.dimText, fontSize: '11px'}}>
                            {_(
                              '{{critical}} critical · {{high}} high · {{medium}} medium',
                              {
                                critical: String(agent.critical),
                                high: String(agent.high),
                                medium: String(agent.medium),
                              },
                            )}
                          </div>
                        ) : null}
                      </TableData>
                      <TableData>
                        {relTime(agent.last_report)}
                        <div style={{color: SurColors.dimText, fontSize: '11px'}}>
                          {_('{{count}} report(s)', {count: String(agent.reports)})}
                        </div>
                      </TableData>
                      <TableData>
                        <div
                          style={{
                            display: 'flex',
                            gap: '14px',
                            alignItems: 'center',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {agent.report_id ? (
                            <Link
                              aria-label={_('View findings: {{- host}}', {
                                host: agent.host,
                              })}
                              to={`report/${agent.report_id}`}
                            >
                              {_('View findings')}
                            </Link>
                          ) : null}
                          <Button
                            aria-label={_('Scan now: {{- host}}', {
                              host: agent.host,
                            })}
                            title={_('Scan now')}
                            onClick={() => scanNow(agent.host)}
                          >
                            {_('Scan now')}
                          </Button>
                        </div>
                      </TableData>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
        </Layout>
      </Layout>
    </React.Fragment>
  );
};

export default EndpointAgentsPage;
