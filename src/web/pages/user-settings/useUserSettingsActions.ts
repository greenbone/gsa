/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useCallback} from 'react';
import {useDispatch} from 'react-redux';
import {ALL_FILTER} from 'gmp/models/filter';
import useGmp from 'web/hooks/useGmp';
import {FILTER_NAME_TO_ENTITY_TYPE} from 'web/pages/user-settings/filter-setting-types';
import {
  loadEntity as loadAlertAction,
  loadEntities as loadAlertsAction,
} from 'web/store/entities/alerts';
import {loadEntities as loadCredentialsAction} from 'web/store/entities/credentials';
import {loadEntities as loadFiltersAction} from 'web/store/entities/filters';
import {loadEntities as loadPortListsAction} from 'web/store/entities/portlists';
import {loadEntities as loadScanConfigsAction} from 'web/store/entities/scanconfigs';
import {loadEntities as loadScannersAction} from 'web/store/entities/scanners';
import {loadEntities as loadSchedulesAction} from 'web/store/entities/schedules';
import {loadEntities as loadTargetsAction} from 'web/store/entities/targets';
import {loadUserSettingsDefaultFilter} from 'web/store/usersettings/defaultfilters/actions';
import {loadUserSettingDefaults} from 'web/store/usersettings/defaults/actions';

const useUserSettingsActions = () => {
  const dispatch = useDispatch();
  const gmp = useGmp();

  const loadAlerts = useCallback(
    // @ts-expect-error
    () => dispatch(loadAlertsAction(gmp)(ALL_FILTER)),
    [dispatch, gmp],
  );
  const loadCredentials = useCallback(
    // @ts-expect-error
    () => dispatch(loadCredentialsAction(gmp)(ALL_FILTER)),
    [dispatch, gmp],
  );
  const loadFilters = useCallback(
    // @ts-expect-error
    () => dispatch(loadFiltersAction(gmp)(ALL_FILTER)),
    [dispatch, gmp],
  );
  const loadPortLists = useCallback(
    // @ts-expect-error
    () => dispatch(loadPortListsAction(gmp)(ALL_FILTER)),
    [dispatch, gmp],
  );
  const loadScanConfigs = useCallback(
    // @ts-expect-error
    () => dispatch(loadScanConfigsAction(gmp)(ALL_FILTER)),
    [dispatch, gmp],
  );
  const loadScanners = useCallback(
    // @ts-expect-error
    () => dispatch(loadScannersAction(gmp)(ALL_FILTER)),
    [dispatch, gmp],
  );
  const loadSchedules = useCallback(
    // @ts-expect-error
    () => dispatch(loadSchedulesAction(gmp)(ALL_FILTER)),
    [dispatch, gmp],
  );
  const loadTargets = useCallback(
    // @ts-expect-error
    () => dispatch(loadTargetsAction(gmp)(ALL_FILTER)),
    [dispatch, gmp],
  );
  const loadUserSettings = useCallback(
    // @ts-expect-error
    () => dispatch(loadUserSettingDefaults(gmp)()),
    [dispatch, gmp],
  );
  const loadAlert = useCallback(
    // @ts-expect-error
    id => dispatch(loadAlertAction(gmp)(id)),
    [dispatch, gmp],
  );

  const loadFilterDefaults = useCallback(
    () =>
      Promise.all(
        Object.values(FILTER_NAME_TO_ENTITY_TYPE).map(entityType => {
          const load = loadUserSettingsDefaultFilter(gmp)(entityType);
          // @ts-expect-error The untyped thunk dispatch returns the load promise.
          return dispatch(load) as unknown as Promise<void>;
        }),
      ),
    [dispatch, gmp],
  );

  return {
    loadAlerts,
    loadCredentials,
    loadFilters,
    loadPortLists,
    loadScanConfigs,
    loadScanners,
    loadSchedules,
    loadTargets,
    loadUserSettings,
    loadAlert,
    loadFilterDefaults,
  };
};

export default useUserSettingsActions;
