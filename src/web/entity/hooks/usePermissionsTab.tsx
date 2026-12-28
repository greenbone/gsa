/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type ReactNode} from 'react';
import type Permission from 'gmp/models/permission';
import {isDefined} from 'gmp/utils/identity';
import ErrorPanel from 'web/components/error/ErrorPanel';
import Loading from 'web/components/loading/Loading';
import {useGetPermissions} from 'web/hooks/use-query/permissions';
import useCapabilities from 'web/hooks/useCapabilities';
import useTranslation from 'web/hooks/useTranslation';

const usePermissionsTab = ({
  enabled = true,
  filter,
}: Parameters<typeof useGetPermissions>[0]) => {
  const [_] = useTranslation();
  const capabilities = useCapabilities();
  const {data, error, isEnabled, isFetched, isFetching, isPending, refetch} =
    useGetPermissions({
      enabled: enabled && capabilities.mayAccess('permission'),
      filter,
    });

  const refetchPermissions = () => {
    if (isEnabled) {
      void refetch();
    }
  };

  const retrying = isFetching && isFetched && !data;
  let errorFeedback: ReactNode;
  if (isEnabled && (error || retrying)) {
    errorFeedback = (
      <ErrorPanel
        action={{
          label: _('Retry'),
          onClick: refetchPermissions,
          isLoading: isFetching,
        }}
        message={_('Could not load permissions.')}
      />
    );
  }

  const tabEntities = isEnabled ? data?.entities : [];

  const renderPermissionsPanel = (
    renderPermissions: (permissions: Permission[]) => ReactNode,
  ) => {
    if (!isDefined(tabEntities)) {
      return (
        errorFeedback ??
        (isPending ? <Loading label={_('Loading permissions...')} /> : null)
      );
    }

    return (
      <>
        {errorFeedback}
        {renderPermissions(tabEntities)}
      </>
    );
  };

  return {
    tabEntities,
    renderPermissionsPanel,
    refetchPermissions,
  };
};

export default usePermissionsTab;
