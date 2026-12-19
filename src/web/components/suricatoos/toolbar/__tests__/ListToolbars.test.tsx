/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The New of the toolbar of each list that creates something (Apêndice C of the
// plan of the F2): the visible text of each one, which the review of the PR reads.
// The toolbars that a list page exports are drawn inside the context of the
// toolbar, as the EntitiesPage gives it; the ones that only exist inside their page
// are drawn by the page, which gives the context itself.

/// <reference types="node" />

import {type ComponentType} from 'react';
import {describe, expect, test, testing} from '@gsa/testing';
import {rendererWith, screen, wait} from 'web/testing';
import i18next from 'i18next';
import fs from 'node:fs';
import path from 'node:path';
import Features from 'gmp/capabilities/features';
import CollectionCounts from 'gmp/collection/collection-counts';
import QueryFilter from 'gmp/models/filter/query-filter';
import {createSession} from 'gmp/testing';
import SurToolbarContext from 'web/components/suricatoos/toolbar/sur-toolbar-context';
import {currentSettingsDefaultResponse} from 'web/pages/__fixtures__/current-settings';
import AgentGroupsListPageToolBarIcons from 'web/pages/agent-groups/AgentGroupsListPageToolBarIcons';
import {ToolBarIcons as AlertsToolBarIcons} from 'web/pages/alerts/ListPage';
import {ToolBarIcons as AuditsToolBarIcons} from 'web/pages/audits/ListPage';
import ContainerImageTargetsListPage from 'web/pages/container-image-targets/ContainerImageTargetsListPage';
import CredentialListPageToolBarIcons from 'web/pages/credentials/CredentialListPageToolBarIcons';
import FiltersListPage from 'web/pages/filters/ListPage';
import GroupsListPage from 'web/pages/groups/ListPage';
import {ToolBarIcons as HostsToolBarIcons} from 'web/pages/hosts/ListPage';
import NotesToolBarIcons from 'web/pages/notes/NoteListPageToolBarIcons';
import OverridesToolBarIcons from 'web/pages/overrides/OverrideListPageToolBarIcons';
import PermissionListPageToolBarIcons from 'web/pages/permissions/PermissionListPageToolBarIcons';
import {ToolBarIcons as PoliciesToolBarIcons} from 'web/pages/policies/ListPage';
import PortListListPageToolBarIcons from 'web/pages/portlists/PortListListPageToolBarIcons';
import {ToolBarIcons as ReportConfigsToolBarIcons} from 'web/pages/reportconfigs/ListPage';
import RoleListPageToolBarIcons from 'web/pages/roles/RoleListPageToolBarIcons';
import {ToolBarIcons as ScanConfigsToolBarIcons} from 'web/pages/scanconfigs/ListPage';
import ScannerListPageToolBarIcons from 'web/pages/scanners/ScannerListPageToolBarIcons';
import {ToolBarIcons as SchedulesToolBarIcons} from 'web/pages/schedules/ListPage';
import TagListPage from 'web/pages/tags/TagListPage';
import TargetListPageToolBarIcons from 'web/pages/targets/TargetListPageToolBarIcons';
import TaskListPageToolBarIcons from 'web/pages/tasks/icons/TaskListPageToolBarIcons';
import UsersListPageToolBarIcons from 'web/pages/users/UsersListPageToolBarIcons';
import WebApplicationTargetsListPage from 'web/pages/web-application-targets/WebApplicationTargetsListPage';
import {defaultFilterLoadingActions} from 'web/store/usersettings/defaultfilters/actions';
import {loadingActions} from 'web/store/usersettings/defaults/actions';

type AnyComponent = ComponentType<Record<string, unknown>>;

const FEATURES = new Features([
  'ENABLE_AGENTS',
  'ENABLE_CONTAINER_SCANNING',
  'ENABLE_WEB_APPLICATION_SCANNING',
  'ENABLE_CREDENTIAL_STORES',
]);

// [list, text of the New, toolbar, prop of the click]; each toolbar takes its own
// props, and the test gives it only the one of the click
const DIRECT: [string, string, unknown, string][] = [
  [
    'agent groups',
    'New Agent',
    AgentGroupsListPageToolBarIcons,
    'onAgentCreateClick',
  ],
  ['alerts', 'New Alert', AlertsToolBarIcons, 'onAlertCreateClick'],
  ['audits', 'New Audit', AuditsToolBarIcons, 'onAuditCreateClick'],
  [
    'credentials',
    'New Credential',
    CredentialListPageToolBarIcons,
    'onCredentialCreateClick',
  ],
  ['hosts', 'New Host', HostsToolBarIcons, 'onHostCreateClick'],
  ['notes', 'New Note', NotesToolBarIcons, 'onNoteCreateClick'],
  ['overrides', 'New Override', OverridesToolBarIcons, 'onOverrideCreateClick'],
  [
    'permissions',
    'New Permission',
    PermissionListPageToolBarIcons,
    'onPermissionCreateClick',
  ],
  ['policies', 'New Policy', PoliciesToolBarIcons, 'onPolicyCreateClick'],
  [
    'port lists',
    'New Port List',
    PortListListPageToolBarIcons,
    'onPortListCreateClick',
  ],
  [
    'report configs',
    'New Report Config',
    ReportConfigsToolBarIcons,
    'onReportConfigCreateClick',
  ],
  ['roles', 'New Role', RoleListPageToolBarIcons, 'onRoleCreateClick'],
  [
    'scan configs',
    'New Scan Config',
    ScanConfigsToolBarIcons,
    'onScanConfigCreateClick',
  ],
  [
    'scanners',
    'New Scanner',
    ScannerListPageToolBarIcons,
    'onScannerCreateClick',
  ],
  ['schedules', 'New Schedule', SchedulesToolBarIcons, 'onScheduleCreateClick'],
  ['targets', 'New Target', TargetListPageToolBarIcons, 'onTargetCreateClick'],
  ['tasks', 'New Task', TaskListPageToolBarIcons, 'onTaskCreateClick'],
  ['users', 'New User', UsersListPageToolBarIcons, 'onUserCreateClick'],
];

// [list, text of the New, page, collection of the gmp, entity type]
const PAGES: [string, string, AnyComponent, string, string][] = [
  [
    'container image targets',
    'New Container Image Target',
    ContainerImageTargetsListPage as AnyComponent,
    'ociimagetargets',
    'ociimagetarget',
  ],
  [
    'filters',
    'New Filter',
    FiltersListPage as AnyComponent,
    'filters',
    'filter',
  ],
  ['groups', 'New Group', GroupsListPage as AnyComponent, 'groups', 'group'],
  ['tags', 'New Tag', TagListPage as AnyComponent, 'tags', 'tag'],
  [
    'web application targets',
    'New Web Application Target',
    WebApplicationTargetsListPage as AnyComponent,
    'webapplicationtargets',
    'webapplicationtarget',
  ],
];

const emptyList = () =>
  testing.fn().mockResolvedValue({
    data: [],
    meta: {filter: QueryFilter.fromString(), counts: new CollectionCounts()},
  });

// the gmp of the tests of these list pages in the upstream (TagListPage.test.tsx and
// ContainerImageTargetsListPage.test.tsx, for example), with empty lists: the
// entity in the singular, the collection in the plural, the filters and the user
const pageGmp = (collection: string, entityType: string) => ({
  filters: {get: emptyList()},
  [entityType]: {
    create: testing.fn().mockResolvedValue({id: 'created-id'}),
    save: testing.fn().mockResolvedValue({id: 'saved-id'}),
    clone: testing.fn().mockResolvedValue({id: 'cloned-id'}),
    delete: testing.fn().mockResolvedValue(undefined),
    export: testing.fn().mockResolvedValue({foo: 'bar'}),
    get: testing.fn().mockResolvedValue({data: {}}),
  },
  [collection]: {
    get: emptyList(),
    getAll: testing.fn().mockResolvedValue({data: []}),
    delete: testing.fn().mockResolvedValue(undefined),
    deleteByFilter: testing.fn().mockResolvedValue(undefined),
    export: testing.fn().mockResolvedValue({data: ''}),
    exportByFilter: testing.fn().mockResolvedValue({data: ''}),
  },
  resourcenames: {getAll: testing.fn().mockResolvedValue({data: []})},
  settings: {manualUrl: 'test/', reloadInterval: -1},
  session: createSession({token: 'token'}),
  user: {
    getSetting: testing.fn().mockResolvedValue({filter: null}),
    currentSettings: testing
      .fn()
      .mockResolvedValue(currentSettingsDefaultResponse),
  },
});

describe('the visible text of the New of each list', () => {
  test.each(DIRECT)(
    'the toolbar of the %s shows "%s" as its New button, the only highlight',
    (_list, text, toolbar, onCreateClick) => {
      const Toolbar = toolbar as AnyComponent;
      const {render} = rendererWith({
        capabilities: true,
        features: FEATURES,
        gmp: {settings: {manualUrl: 'test/'}},
        router: true,
        store: true,
      });
      render(
        <SurToolbarContext.Provider value={true}>
          <Toolbar {...{[onCreateClick]: testing.fn()}} />
        </SurToolbarContext.Provider>,
      );
      expect(screen.getByRole('button', {name: text})).toHaveAttribute(
        'data-sur-destaque',
      );
      expect(document.querySelectorAll('[data-sur-destaque]')).toHaveLength(1);
    },
  );

  test.each(PAGES)(
    'the page of the %s shows "%s" as its New button, the only highlight',
    async (_list, text, Page, collection, entityType) => {
      const {render, store} = rendererWith({
        capabilities: true,
        features: FEATURES,
        gmp: pageGmp(collection, entityType),
        router: true,
        store: true,
      });
      store.dispatch(loadingActions.success({rowsperpage: {value: '10'}}));
      store.dispatch(
        defaultFilterLoadingActions.success(
          entityType,
          QueryFilter.fromString(),
        ),
      );
      render(<Page />);
      await wait();
      expect(screen.getByRole('button', {name: text})).toHaveAttribute(
        'data-sur-destaque',
      );
      expect(document.querySelectorAll('[data-sur-destaque]')).toHaveLength(1);
    },
  );
});

describe('in pt-BR', () => {
  test('in pt-BR, the New of three lists is in sentence case', async () => {
    const catalog = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), 'public/locales/gsa-pt_BR.json'),
        'utf8',
      ),
    );
    i18next.addResourceBundle('pt_BR', 'gsa', catalog, true, true);
    try {
      await i18next.changeLanguage('pt_BR');
      const {render} = rendererWith({
        capabilities: true,
        features: FEATURES,
        gmp: {settings: {manualUrl: 'test/'}},
        router: true,
        store: true,
      });
      const Targets = TargetListPageToolBarIcons as AnyComponent;
      const Alerts = AlertsToolBarIcons as AnyComponent;
      const Tasks = TaskListPageToolBarIcons as AnyComponent;
      render(
        <SurToolbarContext.Provider value={true}>
          <Targets onTargetCreateClick={testing.fn()} />
          <Alerts onAlertCreateClick={testing.fn()} />
          <Tasks onTaskCreateClick={testing.fn()} />
        </SurToolbarContext.Provider>,
      );
      for (const name of ['Novo alvo', 'Novo alerta', 'Nova tarefa']) {
        expect(screen.getByRole('button', {name})).toHaveAttribute(
          'data-sur-destaque',
        );
      }
    } finally {
      await i18next.changeLanguage('en');
      i18next.removeResourceBundle('pt_BR', 'gsa');
    }
  });
});
