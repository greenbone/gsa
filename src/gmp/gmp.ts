/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import ActiveDirectoryCommand from 'gmp/commands/active-directory';
import AgentCommand from 'gmp/commands/agent';
import AgentGroupCommand from 'gmp/commands/agent-group';
import AgentGroupsCommand from 'gmp/commands/agent-groups';
import AgentInstallerCommand from 'gmp/commands/agent-installer';
import AgentsInstallerInstructionsCommand from 'gmp/commands/agent-installer-instruction';
import AgentInstallersCommand from 'gmp/commands/agent-installers';
import AgentsCommand from 'gmp/commands/agents';
import AlertCommand from 'gmp/commands/alert';
import AlertsCommand from 'gmp/commands/alerts';
import AuditCommand from 'gmp/commands/audit';
import AuditReportCommand from 'gmp/commands/audit-report';
import AuditReportsCommand from 'gmp/commands/audit-reports';
import AuditsCommand from 'gmp/commands/audits';
import AuthenticationCommand from 'gmp/commands/auth';
import CertBundAdvisoriesCommand from 'gmp/commands/cert-bund-advisories';
import CertBundAdvisoryCommand from 'gmp/commands/cert-bund-advisory';
import CpeCommand from 'gmp/commands/cpe';
import CpesCommand from 'gmp/commands/cpes';
import CredentialCommand from 'gmp/commands/credential';
import CredentialStoreCommand from 'gmp/commands/credential-store';
import CredentialStoresCommand from 'gmp/commands/credential-stores';
import CredentialsCommand from 'gmp/commands/credentials';
import CveCommand from 'gmp/commands/cve';
import CvesCommand from 'gmp/commands/cves';
import DashboardCommand from 'gmp/commands/dashboards';
import DfnCertAdvisoriesCommand from 'gmp/commands/dfn-cert-advisories';
import DfnCertAdvisoryCommand from 'gmp/commands/dfn-cert-advisory';
import FeedStatusCommand from 'gmp/commands/feed-status';
import FilterCommand from 'gmp/commands/filter';
import FiltersCommand from 'gmp/commands/filters';
import GroupCommand from 'gmp/commands/group';
import GroupsCommand from 'gmp/commands/groups';
import HostCommand from 'gmp/commands/host';
import HostsCommand from 'gmp/commands/hosts';
import LoginCommand from 'gmp/commands/login';
import NoteCommand from 'gmp/commands/note';
import NotesCommand from 'gmp/commands/notes';
import NvtCommand from 'gmp/commands/nvt';
import NvtFamiliesCommand from 'gmp/commands/nvt-families';
import NvtsCommand from 'gmp/commands/nvts';
import OciImageTargetCommand from 'gmp/commands/oci-image-target';
import OciImageTargetsCommand from 'gmp/commands/oci-image-targets';
import OperatingSystemCommand from 'gmp/commands/operatingsystem';
import OperatingSystemsCommand from 'gmp/commands/operatingsystems';
import OverrideCommand from 'gmp/commands/override';
import OverridesCommand from 'gmp/commands/overrides';
import PerformanceCommand from 'gmp/commands/performance';
import PermissionCommand from 'gmp/commands/permission';
import PermissionsCommand from 'gmp/commands/permissions';
import PoliciesCommand from 'gmp/commands/policies';
import PolicyCommand from 'gmp/commands/policy';
import PortListCommand from 'gmp/commands/port-list';
import PortListsCommand from 'gmp/commands/port-lists';
import ReportCommand from 'gmp/commands/report';
import ReportApplicationsCommand from 'gmp/commands/report-applications';
import ReportClosedCvesCommand from 'gmp/commands/report-closed-cves';
import ReportConfigCommand from 'gmp/commands/report-config';
import ReportConfigsCommand from 'gmp/commands/report-configs';
import ReportCvesCommand from 'gmp/commands/report-cves';
import ReportsErrorsCommand from 'gmp/commands/report-errors';
import ReportExportCommand from 'gmp/commands/report-export';
import ReportExportsCommand from 'gmp/commands/report-exports';
import ReportFormatCommand from 'gmp/commands/report-format';
import ReportFormatsCommand from 'gmp/commands/report-formats';
import ReportHostsCommand from 'gmp/commands/report-hosts';
import ReportOperatingSystemsCommand from 'gmp/commands/report-operating-system';
import ReportPortsCommand from 'gmp/commands/report-ports';
import ReportTlsCertificatesCommand from 'gmp/commands/report-tls-certificates';
import ReportsCommand from 'gmp/commands/reports';
import ResourceNamesCommand from 'gmp/commands/resource-names';
import ResultCommand from 'gmp/commands/result';
import ResultsCommand from 'gmp/commands/results';
import RoleCommand from 'gmp/commands/role';
import RolesCommand from 'gmp/commands/roles';
import ScanConfigCommand from 'gmp/commands/scan-config';
import ScanConfigsCommand from 'gmp/commands/scan-configs';
import ScannerCommand from 'gmp/commands/scanner';
import ScannersCommand from 'gmp/commands/scanners';
import ScheduleCommand from 'gmp/commands/schedule';
import SchedulesCommand from 'gmp/commands/schedules';
import TagCommand from 'gmp/commands/tag';
import TagsCommand from 'gmp/commands/tags';
import TargetCommand from 'gmp/commands/target';
import TargetsCommand from 'gmp/commands/targets';
import TaskCommand from 'gmp/commands/task';
import TasksCommand from 'gmp/commands/tasks';
import TicketCommand from 'gmp/commands/ticket';
import TicketsCommand from 'gmp/commands/tickets';
import TimezonesCommand from 'gmp/commands/timezones';
import TlsCertificateCommand from 'gmp/commands/tls-certificate';
import TlsCertificatesCommand from 'gmp/commands/tls-certificates';
import TrashCanCommand from 'gmp/commands/trashcan';
import UserCommand from 'gmp/commands/user';
import UsersCommand from 'gmp/commands/users';
import VulnerabilitiesCommand from 'gmp/commands/vulnerabilities';
import VulnerabilityCommand from 'gmp/commands/vulnerability';
import WebApplicationTargetCommand from 'gmp/commands/web-application-target';
import WebApplicationTargetsCommand from 'gmp/commands/web-application-targets';
import WizardCommand from 'gmp/commands/wizard';
import Http, {type ErrorHandler} from 'gmp/http/http';
import {buildServerUrl, buildUrlParams, type UrlParams} from 'gmp/http/utils';
import {setLocale} from 'gmp/locale/lang';
import logger, {type RootLogger} from 'gmp/log';
import date from 'gmp/models/date';
import type Session from 'gmp/session/session';
import type Settings from 'gmp/settings';
import {isDefined} from 'gmp/utils/identity';

type Listener = () => void;

const log = logger.getLogger('gmp');

class Gmp {
  public readonly settings: Settings;
  public readonly session: Session;

  private readonly log: RootLogger;
  private readonly http: Http;
  private readonly _login: LoginCommand;
  private _logoutListeners: Listener[];
  private _isLoggingOut: boolean = false;

  public readonly agent: AgentCommand;
  public readonly activedirectory: ActiveDirectoryCommand;
  public readonly agents: AgentsCommand;
  public readonly agentgroup: AgentGroupCommand;
  public readonly agentgroups: AgentGroupsCommand;
  public readonly agentinstaller: AgentInstallerCommand;
  public readonly agentinstallersinstructions: AgentsInstallerInstructionsCommand;
  public readonly agentinstallers: AgentInstallersCommand;
  public readonly alert: AlertCommand;
  public readonly alerts: AlertsCommand;
  public readonly audit: AuditCommand;
  public readonly audits: AuditsCommand;
  public readonly auditreport: AuditReportCommand;
  public readonly auditreports: AuditReportsCommand;
  public readonly auth: AuthenticationCommand;
  public readonly certbund: CertBundAdvisoryCommand;
  public readonly certbunds: CertBundAdvisoriesCommand;
  public readonly credential: CredentialCommand;
  public readonly credentials: CredentialsCommand;
  public readonly cpe: CpeCommand;
  public readonly cpes: CpesCommand;
  public readonly credentialstore: CredentialStoreCommand;
  public readonly credentialstores: CredentialStoresCommand;
  public readonly cve: CveCommand;
  public readonly cves: CvesCommand;
  public readonly dashboard: DashboardCommand;
  public readonly dfncert: DfnCertAdvisoryCommand;
  public readonly dfncerts: DfnCertAdvisoriesCommand;
  public readonly feedstatus: FeedStatusCommand;
  public readonly filter: FilterCommand;
  public readonly filters: FiltersCommand;
  public readonly group: GroupCommand;
  public readonly groups: GroupsCommand;
  public readonly host: HostCommand;
  public readonly hosts: HostsCommand;
  public readonly note: NoteCommand;
  public readonly notes: NotesCommand;
  public readonly nvt: NvtCommand;
  public readonly nvtfamilies: NvtFamiliesCommand;
  public readonly nvts: NvtsCommand;
  public readonly ociimagetarget: OciImageTargetCommand;
  public readonly ociimagetargets: OciImageTargetsCommand;
  public readonly operatingsystem: OperatingSystemCommand;
  public readonly operatingsystems: OperatingSystemsCommand;
  public readonly override: OverrideCommand;
  public readonly overrides: OverridesCommand;
  public readonly performance: PerformanceCommand;
  public readonly webapplicationtarget: WebApplicationTargetCommand;
  public readonly webapplicationtargets: WebApplicationTargetsCommand;
  public readonly permission: PermissionCommand;
  public readonly permissions: PermissionsCommand;
  public readonly policy: PolicyCommand;
  public readonly policies: PoliciesCommand;
  public readonly portlist: PortListCommand;
  public readonly portlists: PortListsCommand;
  public readonly report: ReportCommand;
  public readonly reportconfig: ReportConfigCommand;
  public readonly reportconfigs: ReportConfigsCommand;
  public readonly reportapplications: ReportApplicationsCommand;
  public readonly reportclosedcves: ReportClosedCvesCommand;
  public readonly reportcves: ReportCvesCommand;
  public readonly reporterrors: ReportsErrorsCommand;
  public readonly reportexport: ReportExportCommand;
  public readonly reportexports: ReportExportsCommand;
  public readonly reportformat: ReportFormatCommand;
  public readonly reportformats: ReportFormatsCommand;
  public readonly reporthosts: ReportHostsCommand;
  public readonly reports: ReportsCommand;
  public readonly reportports: ReportPortsCommand;
  public readonly reportoperatingsystems: ReportOperatingSystemsCommand;
  public readonly reporttlscertificates: ReportTlsCertificatesCommand;
  public readonly result: ResultCommand;
  public readonly results: ResultsCommand;
  public readonly resourcenames: ResourceNamesCommand;
  public readonly role: RoleCommand;
  public readonly roles: RolesCommand;
  public readonly scanconfig: ScanConfigCommand;
  public readonly scanconfigs: ScanConfigsCommand;
  public readonly scanner: ScannerCommand;
  public readonly scanners: ScannersCommand;
  public readonly schedule: ScheduleCommand;
  public readonly schedules: SchedulesCommand;
  public readonly tag: TagCommand;
  public readonly tags: TagsCommand;
  public readonly target: TargetCommand;
  public readonly targets: TargetsCommand;
  public readonly task: TaskCommand;
  public readonly tasks: TasksCommand;
  public readonly ticket: TicketCommand;
  public readonly tickets: TicketsCommand;
  public readonly timezones: TimezonesCommand;
  public readonly tlscertificate: TlsCertificateCommand;
  public readonly tlscertificates: TlsCertificatesCommand;
  public readonly trashcan: TrashCanCommand;
  public readonly user: UserCommand;
  public readonly users: UsersCommand;
  public readonly vuln: VulnerabilityCommand;
  public readonly vulns: VulnerabilitiesCommand;
  public readonly wizard: WizardCommand;

  constructor({
    settings,
    session,
    http,
  }: {
    settings: Settings;
    session: Session;
    http?: Http;
  }) {
    this.session = session;
    this.settings = settings;

    logger.init(this.settings);

    log.debug('Using gmp settings', settings);

    this.log = logger;

    this.http = http ?? new Http(this.settings, this.session);

    this._login = new LoginCommand(this.http, this.settings.vendorTitle);

    this._logoutListeners = [];

    this.agent = new AgentCommand(this.http);
    this.activedirectory = new ActiveDirectoryCommand(this.http);
    this.agents = new AgentsCommand(this.http);
    this.agentgroup = new AgentGroupCommand(this.http);
    this.agentgroups = new AgentGroupsCommand(this.http);
    this.agentinstaller = new AgentInstallerCommand(this.http);
    this.agentinstallersinstructions = new AgentsInstallerInstructionsCommand(
      this.http,
    );
    this.agentinstallers = new AgentInstallersCommand(this.http);
    this.alert = new AlertCommand(this.http);
    this.alerts = new AlertsCommand(this.http);
    this.audit = new AuditCommand(this.http);
    this.audits = new AuditsCommand(this.http);
    this.auditreport = new AuditReportCommand(this.http);
    this.auditreports = new AuditReportsCommand(this.http);
    this.auth = new AuthenticationCommand(this.http);
    this.certbund = new CertBundAdvisoryCommand(this.http);
    this.certbunds = new CertBundAdvisoriesCommand(this.http);
    this.credential = new CredentialCommand(this.http);
    this.credentials = new CredentialsCommand(this.http);
    this.cpe = new CpeCommand(this.http);
    this.cpes = new CpesCommand(this.http);
    this.credentialstore = new CredentialStoreCommand(this.http);
    this.credentialstores = new CredentialStoresCommand(this.http);
    this.cve = new CveCommand(this.http);
    this.cves = new CvesCommand(this.http);
    this.dashboard = new DashboardCommand(this.http);
    this.dfncert = new DfnCertAdvisoryCommand(this.http);
    this.dfncerts = new DfnCertAdvisoriesCommand(this.http);
    this.feedstatus = new FeedStatusCommand(this.http);
    this.filter = new FilterCommand(this.http);
    this.filters = new FiltersCommand(this.http);
    this.group = new GroupCommand(this.http);
    this.groups = new GroupsCommand(this.http);
    this.host = new HostCommand(this.http);
    this.hosts = new HostsCommand(this.http);
    this.note = new NoteCommand(this.http);
    this.notes = new NotesCommand(this.http);
    this.nvt = new NvtCommand(this.http);
    this.nvtfamilies = new NvtFamiliesCommand(this.http);
    this.nvts = new NvtsCommand(this.http);
    this.ociimagetarget = new OciImageTargetCommand(this.http);
    this.ociimagetargets = new OciImageTargetsCommand(this.http);
    this.operatingsystem = new OperatingSystemCommand(this.http);
    this.operatingsystems = new OperatingSystemsCommand(this.http);
    this.override = new OverrideCommand(this.http);
    this.overrides = new OverridesCommand(this.http);
    this.performance = new PerformanceCommand(this.http);
    this.webapplicationtarget = new WebApplicationTargetCommand(this.http);
    this.webapplicationtargets = new WebApplicationTargetsCommand(this.http);
    this.permission = new PermissionCommand(this.http);
    this.permissions = new PermissionsCommand(this.http);
    this.policy = new PolicyCommand(this.http);
    this.policies = new PoliciesCommand(this.http);
    this.portlist = new PortListCommand(this.http);
    this.portlists = new PortListsCommand(this.http);
    this.report = new ReportCommand(this.http);
    this.reportconfig = new ReportConfigCommand(this.http);
    this.reportapplications = new ReportApplicationsCommand(this.http);
    this.reporthosts = new ReportHostsCommand(this.http);
    this.reportconfigs = new ReportConfigsCommand(this.http);
    this.reportclosedcves = new ReportClosedCvesCommand(this.http);
    this.reportcves = new ReportCvesCommand(this.http);
    this.reporterrors = new ReportsErrorsCommand(this.http);
    this.reportexport = new ReportExportCommand(this.http);
    this.reportexports = new ReportExportsCommand(this.http);
    this.reportformat = new ReportFormatCommand(this.http);
    this.reportformats = new ReportFormatsCommand(this.http);
    this.reportoperatingsystems = new ReportOperatingSystemsCommand(this.http);
    this.reports = new ReportsCommand(this.http);
    this.reportports = new ReportPortsCommand(this.http);
    this.reporttlscertificates = new ReportTlsCertificatesCommand(this.http);
    this.result = new ResultCommand(this.http);
    this.results = new ResultsCommand(this.http);
    this.resourcenames = new ResourceNamesCommand(this.http);
    this.role = new RoleCommand(this.http);
    this.roles = new RolesCommand(this.http);
    this.scanconfig = new ScanConfigCommand(this.http);
    this.scanconfigs = new ScanConfigsCommand(this.http);
    this.scanner = new ScannerCommand(this.http);
    this.scanners = new ScannersCommand(this.http);
    this.schedule = new ScheduleCommand(this.http);
    this.schedules = new SchedulesCommand(this.http);
    this.tag = new TagCommand(this.http);
    this.tags = new TagsCommand(this.http);
    this.target = new TargetCommand(this.http);
    this.targets = new TargetsCommand(this.http);
    this.task = new TaskCommand(this.http);
    this.tasks = new TasksCommand(this.http);
    this.ticket = new TicketCommand(this.http);
    this.tickets = new TicketsCommand(this.http);
    this.timezones = new TimezonesCommand(this.http);
    this.tlscertificate = new TlsCertificateCommand(this.http);
    this.tlscertificates = new TlsCertificatesCommand(this.http);
    this.trashcan = new TrashCanCommand(this.http);
    this.user = new UserCommand(this.http);
    this.users = new UsersCommand(this.http);
    this.vuln = new VulnerabilityCommand(this.http);
    this.vulns = new VulnerabilitiesCommand(this.http);
    this.wizard = new WizardCommand(this.http);
  }

  public async login(username: string, password: string) {
    const {token, timezone, locale, sessionTimeout, jwt} =
      await this._login.login(username, password);

    this._isLoggingOut = false;
    this.http.enableTokenRefresh();

    this.session.login({
      jwt,
      locale,
      sessionTimeout,
      timezone,
      token,
      username,
    });

    setLocale(locale);
  }

  public async doLogout() {
    if (this.session.isLoggedIn()) {
      this._isLoggingOut = true;
      const url = this.buildUrl('logout');
      const args = {token: this.session.token};

      try {
        if (this.session.jwt) {
          await this.http.prepareLogout();
          await this.http.request('post', {url});
        } else {
          await this.http.request('get', {url, args});
        }
      } catch (err) {
        log.error('Error on logout', err);
      } finally {
        this.logout();
      }
    }

    return Promise.resolve();
  }

  public async refreshSession() {
    if (!this._isLoggingOut && this.session.isLoggedIn()) {
      if (
        this.session.jwt &&
        this.session.sessionTimeout?.isAfter(date()) === false
      ) {
        await this.doLogout();
        return;
      }
      await this.http.refreshSession();
    }
  }

  public isLoggingOut() {
    return this._isLoggingOut;
  }

  public logout() {
    this.session.logout();

    for (const listener of this._logoutListeners) {
      listener();
    }
  }

  public subscribeToLogout(listener: Listener) {
    this._logoutListeners.push(listener);

    return () =>
      (this._logoutListeners = this._logoutListeners.filter(
        l => l !== listener,
      ));
  }

  public buildUrl(path: string, params?: UrlParams, anchor?: string) {
    let url = buildServerUrl(
      this.settings.apiServer,
      path,
      this.settings.apiProtocol,
    );

    if (isDefined(params)) {
      url += '?' + buildUrlParams(params);
    }

    if (isDefined(anchor)) {
      url += '#' + anchor;
    }
    return url;
  }

  public addHttpErrorHandler(handler: ErrorHandler) {
    return this.http.addErrorHandler(handler);
  }
}

export default Gmp;
